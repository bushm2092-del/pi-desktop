import { randomUUID } from "node:crypto";
import { DesktopCompletion } from "./desktop-completion.js";
import type { ExtensionUIContext } from "@earendil-works/pi-coding-agent";
import { type Component, type EditorComponent, type OverlayHandle } from "@earendil-works/pi-tui";
import type { ExtensionState } from "@pi-desktop/protocol";
import type { UiServices } from "./pi-sdk.js";
import { PiScreen } from "./pi-screen.js";

type View = Component & { dispose?(): void };
type EditorFactory = ReturnType<ExtensionUIContext["getEditorComponent"]>;
type Widget = Parameters<ExtensionUIContext["setWidget"]>[1] | string[];
type CustomOptions = Parameters<ExtensionUIContext["custom"]>[1];

export class PiComponents {
  private screen: PiScreen;
  private widgets = new Map<string, { component: View; below: boolean }>();
  private header?: View;
  private footer?: View;
  private data?: ReturnType<UiServices["footer"]>;
  private current?: { id: string; view?: View; overlay?: OverlayHandle; cancel(): void };
  private editor?: EditorComponent & { dispose?(): void };
  private editorId = randomUUID();
  private listeners = new Set<Parameters<ExtensionUIContext["onTerminalInput"]>[0]>();
  readonly completion: DesktopCompletion;
  private completionId?: string;
  // Fleet controls inspect the focused TUI component even when CodeMirror owns the display.
  private readonly desktop = {
    render: () => [],
    invalidate() {},
    handleInput() {},
    getText: () => this.text,
    setText: (value: string) => this.write(value),
  };
  factory?: EditorFactory;
  private text = "";
  private cursor = 0;
  private draft?: ExtensionState["draft"];
  private submitted?: string;
  private closed = false;
  private title?: string;
  private expanded?: boolean;
  private hiddenThinking?: string;
  private workingVisible = true;
  private indicator?: ExtensionState["indicator"];
  private queued = false;

  constructor(
    readonly services: UiServices,
    private readonly changed: () => void,
    private readonly error: (error: unknown) => void,
  ) {
    this.completion = new DesktopCompletion(services);
    this.screen = new PiScreen(
      () => this.update(),
      (title) => this.setTitle(title),
    );
  }

  private update() {
    if (this.closed || this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      if (!this.closed) this.changed();
    });
  }

  private dispose(view?: View) {
    try {
      view?.dispose?.();
    } catch (err) {
      this.error(err);
    }
  }

  private lines(view?: View) {
    if (!view) return [];
    try {
      return [...view.render(this.screen.terminal.columns)].map((line) => this.screen.clean(line));
    } catch (err) {
      this.error(err);
      return [];
    }
  }

  get snapshot() {
    const current = this.current;
    const overlay = this.screen.hasOverlay();
    const visible = current?.view && (!current.overlay || overlay);
    let lines: string[] = [];
    if (visible || overlay) {
      try {
        lines = this.screen.frame(current?.overlay ? undefined : current?.view);
      } catch (err) {
        this.error(err);
        current?.cancel();
      }
    }
    const widgets = [...this.widgets.values()];
    return {
      columns: this.screen.terminal.columns,
      header: this.lines(this.header),
      footer: this.lines(this.footer),
      above: widgets.flatMap((w) => (w.below ? [] : this.lines(w.component))),
      below: widgets.flatMap((w) => (w.below ? this.lines(w.component) : [])),
      screen: visible || overlay ? { id: current?.id ?? this.editorId, lines, overlay } : undefined,
      editorChoice: this.factory ? this.editorId : undefined,
      keyboard: !this.editor && this.listeners.size ? this.editorId : undefined,
      completion: !this.editor ? this.completionId : undefined,
      editor: this.editor ? { id: this.editorId, lines: this.lines(this.editor) } : undefined,
      draft: this.draft,
      title: this.title,
      expanded: this.expanded,
      hiddenThinking: this.hiddenThinking,
      workingVisible: this.workingVisible,
      indicator: this.indicator,
    };
  }

  resize(columns: number, rows: number) {
    this.screen.resize(columns, rows);
  }
  setTitle(title: string) {
    this.title = title;
    this.update();
  }
  status(key: string, text?: string) {
    this.data?.setExtensionStatus(key, text);
    this.screen.requestRender();
  }

  setWidget(key: string, content: Widget, below: boolean) {
    this.dispose(this.widgets.get(key)?.component);
    this.widgets.delete(key);
    if (content) {
      const component = Array.isArray(content)
        ? { render: () => content, invalidate() {} }
        : content(this.screen, this.services.theme);
      this.widgets.set(key, { component, below });
    }
    this.update();
  }

  custom<T>(
    factory: (
      screen: PiScreen,
      theme: UiServices["theme"],
      keys: UiServices["keys"],
      done: (value: T) => void,
    ) => View | Promise<View>,
    options?: CustomOptions,
  ): Promise<T> {
    if (this.closed) return Promise.resolve(undefined as T);
    this.cancel();
    return new Promise<T>((resolve, reject) => {
      const task: NonNullable<PiComponents["current"]> = { id: randomUUID(), cancel: () => finish(undefined as T) };
      const finish = (value: T, err?: unknown) => {
        if (task !== this.current) return;
        this.current = undefined;
        task.overlay?.hide();
        if (task.view) this.screen.removeChild(task.view);
        this.dispose(task.view);
        this.screen.setFocus(this.editor ?? this.desktop);
        this.update();
        if (err) reject(err);
        else resolve(value);
      };
      this.current = task;
      const { theme, keys } = this.services;
      void Promise.resolve()
        .then(() => (task === this.current ? factory(this.screen.mount(), theme, keys, finish) : undefined))
        .then((view) => {
          if (!view) return;
          if (task !== this.current) {
            this.dispose(view);
            return;
          }
          task.view = view;
          if (options?.overlay) {
            const layout = options.overlayOptions;
            task.overlay = this.screen.showOverlay(view, typeof layout === "function" ? layout() : layout);
            options.onHandle?.(task.overlay);
          } else {
            this.screen.addChild(view);
            this.screen.setFocus(view);
          }
          this.update();
        })
        .catch((err) => finish(undefined as T, err));
    });
  }

  input(id: string, data: string | null) {
    if (this.closed || id !== (this.current?.id ?? this.editorId)) return {};
    if (data === null) {
      if (this.current) this.cancel();
      else this.screen.hideOverlay();
      return {};
    }
    this.submitted = undefined;
    this.screen.input(data);
    return { submit: this.submitted };
  }
  cancel() {
    this.current?.cancel();
  }

  sent(text: string) {
    if (this.text.trim() === text.trim()) this.sync("", 0, this.draft?.id);
  }

  sync(text: string, cursor: number, ack?: string) {
    if (this.draft && this.draft.id !== ack) return;
    if (this.draft) this.update();
    this.draft = undefined;
    this.text = text;
    this.cursor = Math.min(text.length, cursor);
    if (this.editor && this.editor.getText() !== text) this.editor.setText(text);
  }
  private write(text: string, cursor = text.length) {
    this.text = text;
    this.cursor = cursor;
    this.draft = { text, id: randomUUID() };
    this.update();
  }

  key(id: string, data: string) {
    if (this.closed || this.current || this.editor || id !== this.editorId) return data;
    for (const listener of this.listeners) {
      const result = listener(data);
      if (result?.consume || result?.data === "") return null;
      data = result?.data ?? data;
    }
    return data;
  }
  suggest(id: string, text: string, cursor: number, force: boolean) {
    if (this.closed || this.editor || id !== this.completionId) return null;
    return this.completion.suggest(text, cursor, force);
  }
  mode(id: string, terminal: boolean) {
    if (!this.factory || id !== this.editorId || this.current || !!this.editor === terminal) return;
    this.installEditor(terminal);
  }
  private installEditor(terminal = false) {
    if (this.closed) return;
    this.completion.cancel();
    this.editorId = randomUUID();
    if (this.editor) {
      this.screen.removeChild(this.editor);
      this.dispose(this.editor);
      this.editor = undefined;
    }
    if (terminal && this.factory) {
      const { keys, editorTheme } = this.services;
      const tui = this.screen.mount();
      const editor = this.factory(tui, editorTheme, keys);
      this.editor = editor;
      editor.setText(this.text);
      editor.onChange = (text) => {
        if (text !== this.text) this.write(text);
      };
      editor.onSubmit = (text) => {
        this.submitted = text;
        editor.addToHistory?.(text);
      };
      editor.setAutocompleteProvider?.(this.completion.current);
      tui.addChild(editor);
      if (!this.current) tui.setFocus(editor);
    } else if (!this.current) this.screen.setFocus(this.desktop);
    this.update();
  }

  hooks(statuses: Map<string, string>) {
    const { services } = this;
    return {
      theme: services.theme,
      getTheme: services.getTheme,
      getAllThemes: services.getAllThemes,
      setTheme: (value) => {
        const result = services.setTheme(value);
        this.screen.invalidate();
        this.update();
        return result;
      },
      setTitle: (title) => this.setTitle(title),
      setWorkingVisible: (value) => {
        this.workingVisible = value;
        this.update();
      },
      setWorkingIndicator: (value) => {
        this.indicator = value;
        this.update();
      },
      setHiddenThinkingLabel: (value) => {
        this.hiddenThinking = value;
        this.update();
      },
      getToolsExpanded: () => this.expanded ?? false,
      setToolsExpanded: (value) => {
        this.expanded = value;
        this.update();
      },
      setHeader: (factory) => {
        this.dispose(this.header);
        this.header = factory?.(this.screen, services.theme);
        this.update();
      },
      setFooter: (factory) => {
        this.dispose(this.footer);
        this.data?.dispose();
        this.data = factory ? services.footer() : undefined;
        for (const [key, value] of statuses) this.data?.setExtensionStatus(key, value);
        this.footer = factory?.(this.screen, services.theme, this.data!);
        this.update();
      },
      setWidget: (key, content, options) => this.setWidget(key, content, options?.placement === "belowEditor"),
      custom: (factory, options) => this.custom(factory, options),
      getEditorText: () => this.editor?.getExpandedText?.() ?? this.editor?.getText() ?? this.text,
      setEditorText: (text) => {
        this.editor?.setText(text);
        this.write(text);
      },
      pasteToEditor: (text) => {
        if (this.editor?.insertTextAtCursor) {
          this.editor.insertTextAtCursor(text);
          this.write(this.editor.getText());
        } else
          this.write(this.text.slice(0, this.cursor) + text + this.text.slice(this.cursor), this.cursor + text.length);
      },
      getEditorComponent: () => this.factory,
      setEditorComponent: (factory) => {
        this.factory = factory;
        this.installEditor();
      },
      addAutocompleteProvider: (factory) => {
        this.completion.add(factory);
        this.completionId = randomUUID();
        this.editor?.setAutocompleteProvider?.(this.completion.current);
        this.update();
      },
      onTerminalInput: (handler) => {
        const off = this.screen.addInputListener(handler);
        this.listeners.add(handler);
        if (!this.editor && !this.current) this.screen.setFocus(this.desktop);
        this.update();
        let active = true;
        return () => {
          if (!active || this.closed) return;
          active = false;
          off();
          this.listeners.delete(handler);
          this.update();
        };
      },
    } satisfies Partial<ExtensionUIContext>;
  }

  close() {
    this.closed = true;
    this.completion.cancel();
    this.listeners.clear();
    this.cancel();
    this.dispose(this.editor);
    this.dispose(this.header);
    this.dispose(this.footer);
    this.data?.dispose();
    for (const w of this.widgets.values()) this.dispose(w.component);
    this.screen.dispose();
  }
}
