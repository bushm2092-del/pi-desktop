import { EventEmitter, once } from "node:events";
import { randomUUID } from "node:crypto";
import type { BrowserOperation } from "@pi-desktop/platform/desktop";
import {
  browserToolCall,
  browserToolTargets,
  type BrowserToolCall,
  type BrowserToolResult,
} from "@pi-desktop/protocol";
import type { WebContents } from "electron";
import { PanelBridge } from "./panel-bridge.js";
import { BrowserTab } from "./tabs.js";
import { BrowserWorkspace } from "./workspaces.js";

const pageOperations = {
  browser_page_operation: "evaluate",
  browser_download: "download",
  browser_navigate: "navigate",
  browser_navigate_back: "back",
  browser_snapshot: "snapshot",
  browser_find: "find",
  browser_click: "click",
  browser_hover: "hover",
  browser_drag: "drag",
  browser_type: "type",
  browser_fill_form: "fill",
  browser_select_option: "select",
  browser_press_key: "press",
  browser_handle_dialog: "dialog",
  browser_console_messages: "console",
  browser_evaluate: "evaluate",
  browser_file_upload: "upload",
  browser_drop: "drop",
  browser_resize: "resize",
  browser_network_requests: "network",
  browser_network_request: "network",
  browser_mouse_click_xy: "mouse",
  browser_mouse_move_xy: "mouse",
  browser_mouse_drag_xy: "mouse",
  browser_mouse_wheel: "mouse",
  browser_wait_for: "wait",
  browser_screenshot: "screenshot",
} satisfies Record<string, BrowserOperation>;

/** Operations that only read the page; their results have no side effects to report. */
const readOnlyOperations = new Set<BrowserOperation>(["snapshot", "find", "screenshot", "console", "network"]);

function result(value: object): BrowserToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value) }] };
}

export class BrowserAutomationHost {
  readonly panel: PanelBridge;
  private readonly tabs = new Map<string, BrowserTab>();
  private readonly guestTabs = new WeakMap<WebContents, BrowserTab>();
  private readonly workspaces = new Map<string, BrowserWorkspace>();
  private readonly userDefaults = new Map<string, BrowserWorkspace>();
  private readonly defaults = new Map<string, BrowserWorkspace>();
  private readonly queues = new Map<string, Promise<unknown>>();
  private readonly changes = new EventEmitter();
  private rendererSession = new AbortController();

  constructor(
    renderer: WebContents,
    private readonly acceptsUrl: (value: string) => boolean,
  ) {
    this.panel = new PanelBridge(renderer);
    this.panel.lifetime.signal.addEventListener("abort", () => this.reset());
    renderer.on("did-start-navigation", (event) => {
      if (event.isMainFrame && !event.isSameDocument) this.reset();
    });
  }

  private reset() {
    this.rendererSession.abort(new Error("The browser panel was reloaded"));
    this.rendererSession = new AbortController();
    for (const tab of this.tabs.values()) tab.invalidate();
    this.tabs.clear();
    this.workspaces.clear();
    this.defaults.clear();
    this.userDefaults.clear();
    this.queues.clear();
    this.panel.setView(null, null);
  }

  bindGuest(threadId: string, tabId: string, guest: WebContents) {
    const tab = this.tabs.get(tabId) ?? new BrowserTab(tabId, threadId, this.panel, this.defaultUserSpace(threadId).id, "unknown");
    const bound = this.guestTabs.get(guest);
    if (bound || tab.threadId !== threadId || tab.guest) return;
    this.guestTabs.set(guest, tab);
    tab.attach(guest);
    this.tabs.set(tabId, tab);
    guest.once("destroyed", () => {
      if (tab.guest === guest && this.tabs.get(tabId) === tab) this.tabs.delete(tabId);
    });
    this.changes.emit(tabId);
    this.notifyAuthorization(tab);
  }

  control(threadId: string, action: "grant" | "take" | "resume", id: string) {
    if (action === "grant") {
      const tab = this.requireTab(threadId, id);
      tab.browserId ??= this.defaultWorkspace(threadId).id;
      this.notifyAuthorization(tab);
      return;
    }
    const workspace = this.requireWorkspace(threadId, id);
    if (action === "take") this.take(workspace);
    else workspace.resume();
  }

  run(threadId: string, input: BrowserToolCall, signal: AbortSignal): Promise<BrowserToolResult> {
    const call = browserToolCall(input?.name, input?.args);
    signal = AbortSignal.any([signal, this.panel.lifetime.signal, this.rendererSession.signal]);
    // A chooser must be armed before its click and must not occupy the action queue.
    if (call.name === "browser_wait_file_chooser" || call.name === "browser_wait_event") {
      const tab = this.requireTab(threadId, call.args.tabId);
      if (!tab.browserId || !call.args.pageLabel) throw new Error("Expected a managed page");
      const workspace = this.requireWorkspace(threadId, tab.browserId);
      if (workspace.ownership !== "agent" || workspace.labels.get(tab.id) !== call.args.pageLabel)
        throw new Error("Agent does not control this page");
      if (call.name === "browser_wait_event") {
        return tab.waitPageEvent(call.args.event, call.args.timeout ?? 10_000, signal).then(async event => {
          if (typeof event !== "string") return result(event);
          if (!this.acceptsUrl(event)) throw new Error("Popup address is blocked");
          if (workspace.ownership !== "agent") throw new Error("Agent does not control this space");
          // Reuse the normal serialized open path, after the triggering input has finished.
          return this.run(threadId, browserToolCall("browser_open_tab", {browserId: workspace.id, url: event}), signal);
        });
      }
      return tab.waitForFileChooser(call.args.timeout ?? 15_000, signal).then(result);
    }
    // A conversation has one visible right panel and therefore one foreground operation at a time.
    const previous = this.queues.get(threadId) ?? Promise.resolve();
    const current = previous
      .catch(() => {})
      .then(() => {
        signal.throwIfAborted();
        return this.execute(threadId, call, signal);
      });
    this.queues.set(threadId, current);
    const clear = () => {
      if (this.queues.get(threadId) === current) this.queues.delete(threadId);
    };
    void current.then(clear, clear);
    return current;
  }

  private notifyAuthorization(tab: BrowserTab) {
    this.panel.notify({ type: "tab", tabId: tab.id, browserId: tab.browserId });
  }

  private createWorkspace(threadId: string, name?: string) {
    const workspace = new BrowserWorkspace(this.panel, threadId, name);
    this.workspaces.set(workspace.id, workspace);
    return workspace;
  }

  async preview(threadId: string, tabId: string) {
    return this.requireTab(threadId, tabId).preview();
  }

  async addUserPage(threadId: string, browserId: string) {
    await this.open(this.requireWorkspace(threadId, browserId), "about:blank", this.rendererSession.signal, "unknown");
  }

  async createUserSpace(threadId: string, name: string) {
    const space = this.createWorkspace(threadId, name);
    try {
      await this.open(space, "about:blank", this.rendererSession.signal, "unknown");
      space.finish(false);
    } catch (error) {
      this.workspaces.delete(space.id);
      throw error;
    }
  }

  private defaultUserSpace(threadId: string) {
    let space = this.userDefaults.get(threadId);
    if (!space) {
      space = this.createWorkspace(threadId, "默认空间");
      this.userDefaults.set(threadId, space);
      space.finish(false);
    }
    return space;
  }

  private defaultWorkspace(threadId: string) {
    let workspace = this.defaults.get(threadId);
    if (!workspace) {
      workspace = this.createWorkspace(threadId);
      this.defaults.set(threadId, workspace);
    }
    return workspace;
  }

  private requireWorkspace(threadId: string, browserId?: string) {
    if (!browserId) return this.defaultWorkspace(threadId);
    const workspace = this.workspaces.get(browserId);
    if (workspace?.threadId !== threadId) throw new Error("Browser workspace not found in this conversation");
    return workspace;
  }

  private requireTab(threadId: string, tabId: string) {
    const tab = this.tabs.get(tabId);
    if (tab?.threadId !== threadId) throw new Error("Browser tab not found in this conversation");
    return tab;
  }

  private userWorkspace(threadId: string) {
    return [...this.workspaces.values()].find(
      (workspace) => workspace.threadId === threadId && workspace.ownership === "agentDelegatedToUser",
    );
  }

  private async waitForControl(threadId: string, signal: AbortSignal) {
    let workspace: BrowserWorkspace | undefined;
    while ((workspace = this.userWorkspace(threadId))) await workspace.waitForAgent(signal);
    signal.throwIfAborted();
  }

  private take(workspace: BrowserWorkspace, reason?: string) {
    workspace.take(reason);
    for (const tab of this.tabs.values()) if (tab.browserId === workspace.id) tab.invalidate();
  }

  private async open(workspace: BrowserWorkspace, url: string, signal: AbortSignal, openedBy: "agent" | "unknown" = "agent") {
    const id = randomUUID();
    const tab = new BrowserTab(id, workspace.threadId, this.panel, workspace.id, openedBy);
    const openPage = async (signal: AbortSignal) => {
      this.tabs.set(id, tab);
      try {
        await this.panel.command({ type: "open", threadId: tab.threadId, tabId: id, url, spaceId: workspace.id, userInitiated: openedBy === "unknown" }, signal);
        const alive = AbortSignal.any([signal, tab.closed.signal]);
        const attached = AbortSignal.any([alive, AbortSignal.timeout(15_000)]);
        while (!tab.guest) {
          await once(this.changes, id, { signal: attached }).catch((error: unknown) => {
            throw alive.aborted ? error : new Error("The browser tab was not created in time");
          });
        }
        if (url !== "about:blank") await tab.waitForLoad(url, alive);
        if (url !== "about:blank" && !this.acceptsUrl(tab.guest.getURL()))
          throw new Error("Browser tab did not load the requested page");
        return result({
          label: openedBy === "agent" ? workspace.labelPage(id) : undefined,
          openedBy: tab.openedBy,
          targetId: tab.guest.getOrCreateDevToolsTargetId(),
          tabId: id,
          browserId: workspace.id,
          url: tab.guest.getURL(),
          ...(tab.guest.isLoading() && { loading: true }),
        });
      } catch (error) {
        if (this.userWorkspace(tab.threadId)) throw error;
        this.tabs.delete(id);
        // A client cancellation may occur after the renderer has already created the tab.
        void this.panel
          .command({ type: "close", threadId: tab.threadId, tabId: id }, this.panel.lifetime.signal)
          .catch(() => {});
        throw error;
      }
    };
    if (openedBy === "unknown") return openPage(signal);
    return workspace.operate("open", id, new URL(url).hostname, signal, (_action, active) => openPage(active));
  }

  private async execute(
    threadId: string,
    call: BrowserToolCall,
    signal: AbortSignal,
  ): Promise<BrowserToolResult> {
    switch (call.name) {
      case "browser_wait_event":
      case "browser_wait_file_chooser": throw new Error("Chooser wait cannot run on the action queue");
      case "browser_list_spaces":
        return result([...this.workspaces.values()].filter(s => s.threadId === threadId)
          .map(s => ({ spaceId: s.id, name: s.name, ownership: s.ownership })));
      case "browser_space_control": {
        const workspace = this.requireWorkspace(threadId, call.args.browserId);
        const action = call.args.action;
        const members = [...this.tabs.values()].filter(tab => tab.browserId === workspace.id);
        switch (action.type) {
          case "cdp": {
            if (workspace.ownership !== "agent") throw new Error("Agent does not control this space");
            const targets = members.flatMap(tab => tab.guest && !tab.guest.isDestroyed() ? [{
              targetId: tab.guest.getOrCreateDevToolsTargetId(), type: "page",
              title: tab.guest.getTitle(), url: tab.guest.getURL(), attached: tab.guest.debugger.isAttached(),
            }] : []);
            if (action.command === "Target.getTargets") return result({ targetInfos: targets });
            if (action.command === "Browser.getVersion") return result({
              protocolVersion: "1.3", product: "Chrome/" + process.versions.chrome, jsVersion: process.versions.v8,
              userAgent: members[0]?.guest?.getUserAgent() ?? "", revision: "",
            });
            const targetInfo = targets.find(target => target.targetId === action.params?.targetId);
            if (!targetInfo) throw new Error("Target is outside this space");
            return result({ targetInfo });
          }
          case "tabs":
            return result(members.map(tab => ({ tabId: tab.id, label: workspace.labels.get(tab.id),
              openedBy: tab.openedBy, title: tab.guest?.getTitle(), url: tab.guest?.getURL(),
              active: this.panel.isVisible(threadId, tab.id) })));
          case "claim": workspace.claim(); break;
          case "takeOver":
            if (workspace.ownership === "user") throw new Error("Claim this space first");
            workspace.resume(); break;
          case "wait":
            if (workspace.ownership === "user") throw new Error("Claim this space first");
            await workspace.waitForAgent(action.timeout ? AbortSignal.any([signal, AbortSignal.timeout(action.timeout)]) : signal); break;
          case "handOff":
            if (workspace.ownership !== "agent") throw new Error("Agent does not control this space");
            this.take(workspace); break;
          case "release": {
            if (workspace.ownership !== "agent") throw new Error("Agent does not control this space");
            const member = members.find(tab => workspace.labels.get(tab.id) === action.label);
            if (!member || member.openedBy === "agent") throw new Error("Expected a managed user tab");
            workspace.labels.delete(member.id);
            break;
          }
          case "adopt": {
            if (workspace.ownership !== "agent") throw new Error("Agent does not control this space");
            const member = members.find(tab => tab.id === action.tabId);
            if (!member) throw new Error("Tab does not belong to this space");
            return result({ tabId: member.id, label: workspace.labelPage(member.id, action.as), openedBy: member.openedBy, targetId: member.guest?.getOrCreateDevToolsTargetId() });
          }
          case "finish": {
            if (workspace.ownership !== "agent") throw new Error("Agent does not control this space");
            const keep = new Set(action.keep === "all" ? members.flatMap(tab => workspace.labels.get(tab.id) ?? []) : action.keep);
            for (const label of keep) {
              if (!members.some(tab => workspace.labels.get(tab.id) === label)) throw new Error("Unknown page: " + label);
            }
            const closed: string[] = [];
            for (const tab of members) {
              if (tab.openedBy !== "agent" || keep.has(workspace.labels.get(tab.id) ?? "")) continue;
              await this.panel.command({ type: "close", threadId, tabId: tab.id }, signal);
              this.tabs.delete(tab.id);
              const label = workspace.labels.get(tab.id);
              if (label) closed.push(label);
            }
            workspace.finish();
            if (this.userDefaults.get(threadId) !== workspace && ![...this.tabs.values()].some(tab => tab.browserId === workspace.id)) {
              this.workspaces.delete(workspace.id);
              if (this.defaults.get(threadId) === workspace) this.defaults.delete(threadId);
            }
            return result({ ownership: workspace.ownership, kept: [...keep], closed });
          }
        }
        return result({ ownership: workspace.ownership });
      }
      case "browser_new_page": {
        const workspace = this.requireWorkspace(threadId, call.args.browserId);
        if (workspace.ownership !== "agent") throw new Error("Agent does not control this space");
        return this.open(workspace, "about:blank", signal);
      }
      case "browser_task_space": {
        const key = call.args.key;
        let workspace = [...this.workspaces.values()].find(
          space => space.threadId === threadId && (space.id === key || space.name === key),
        );
        if (workspace && call.args.profileId) throw new Error("profileId applies only when creating a new space");
        if (workspace?.ownership === "user" && workspace.name === key) throw new Error("Task space name in use");
        if (!workspace) {
          if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key))
            throw new Error("Browser workspace not found in this conversation");
          workspace = this.createWorkspace(threadId, key);
          try {
            await this.open(workspace, "about:blank", signal);
          } catch (error) {
            this.workspaces.delete(workspace.id);
            throw error;
          }
        }
        return result({
          spaceId: workspace.id, name: workspace.name,
          ownership: workspace.ownership,
          userTabId: [...this.tabs.values()].find(tab => tab.browserId === workspace.id && this.panel.isVisible(threadId, tab.id))?.id,
          pages: [...workspace.labels].filter(([id]) => this.tabs.has(id)).map(([tabId, label]) => ({ tabId, label, openedBy: this.tabs.get(tabId)?.openedBy, targetId: this.tabs.get(tabId)?.guest?.getOrCreateDevToolsTargetId() })),
        });
      }
      case "browser_create_workspace": {
        const workspace = this.createWorkspace(threadId, call.args.name);
        return result({ browserId: workspace.id, name: workspace.name });
      }
      case "browser_list_tabs": {
        const workspace = call.args.browserId
          ? this.requireWorkspace(threadId, call.args.browserId)
          : undefined;
        const tabs = [...this.tabs.values()].flatMap((tab) =>
          tab.threadId === threadId &&
          tab.browserId &&
          tab.guest &&
          !tab.guest.isDestroyed() &&
          (!workspace || tab.browserId === workspace.id)
            ? [
                {
                  tabId: tab.id,
                  browserId: tab.browserId,
                  title: tab.guest.getTitle(),
                  url: tab.guest.getURL(),
                  visible: this.panel.isVisible(threadId, tab.id),
                },
              ]
            : [],
        );
        return result({ tabs });
      }
      case "browser_open_tab":
        await this.waitForControl(threadId, signal);
        if (!this.acceptsUrl(call.args.url))
          throw new Error("This address cannot be opened in the embedded browser");
        {
          const workspace = this.requireWorkspace(threadId, call.args.browserId);
          if (workspace.ownership !== "agent") throw new Error("Agent does not control this space");
          return this.open(workspace, call.args.url, signal);
        }
      case "browser_handoff": {
        const visible = this.panel.visibleTab(threadId);
        const workspace =
          this.userWorkspace(threadId) ??
          this.requireWorkspace(
            threadId,
            call.args.browserId ?? (visible ? this.tabs.get(visible)?.browserId : undefined),
          );
        this.take(workspace, call.args.reason);
        await workspace.waitForAgent(signal);
        return result({ browserId: workspace.id, control: "agent", refreshSnapshot: true });
      }
    }

    if (!call.args.pageLabel) await this.waitForControl(threadId, signal);
    const { tabId } = call.args;
    const tab = this.requireTab(threadId, tabId);
    if (!tab.browserId) throw new Error("This tab has not been shared with the Agent");
    const workspace = this.requireWorkspace(threadId, tab.browserId);
    if (workspace.ownership === "user") throw new Error("Claim this space first");
    if (call.args.pageLabel && workspace.ownership !== "agent") throw new Error("The user controls this space");
    if (call.args.pageLabel && workspace.labels.get(tabId) !== call.args.pageLabel)
      throw new Error("This page handle has expired");
    const operation = call.name === "browser_close_tab" ? "close" : pageOperations[call.name];
    return workspace.operate(operation, tabId, tab.guest?.getTitle(), signal, async (action, signal) => {
      if (call.name === "browser_close_tab") {
        if (tab.openedBy !== "agent") throw new Error("Release this user page instead of closing it");
        await this.panel.command({ type: "close", threadId, tabId }, signal);
        tab.invalidate();
        this.tabs.delete(tabId);
        return result({ tabId, closed: true });
      }
      signal = AbortSignal.any([signal, tab.closed.signal]);
      if (call.args.pageLabel || this.tabs.get(this.panel.visibleTab(threadId) ?? "")?.browserId !== workspace.id) return this.runOnTab(tab, call, signal);
      await this.panel.command({ type: "show", threadId, tabId }, signal);
      await this.panel.waitForView(threadId, tabId, signal);
      const stopWatching = this.panel.whileVisible(threadId, tabId, action);
      try {
        return await this.runOnTab(tab, call, signal);
      } finally {
        stopWatching();
      }
    });
  }

  private async runOnTab(
    tab: BrowserTab,
    call: Extract<BrowserToolCall, { name: keyof typeof pageOperations }>,
    signal: AbortSignal,
  ): Promise<BrowserToolResult> {
    if (call.name === "browser_page_operation" && call.args.operation.method === "info" && tab.pendingDialog)
      return result({dialog: tab.pendingDialog});
    if (call.name === "browser_handle_dialog" && call.args.pageLabel && !tab.pendingDialog)
      return {content: [{type: "text", text: "false"}]};
    if (call.name === "browser_download") {
      const value = await tab.downloads.command(call.args.id, call.args.action, call.args.destination);
      return {content: [{type: "text", text: JSON.stringify(value)}]};
    }
    const { tabId: _, pageLabel: _label, ...args } = call.args;
    const { snapshotId, ...params } = args as Record<string, unknown>;
    if (call.name === "browser_navigate" && !this.acceptsUrl(call.args.url)) {
      throw new Error("This address cannot be opened in the embedded browser");
    }
    const targets = browserToolTargets(call);
    // Element references survive input actions on unchanged nodes; navigation and failures clear them.
    if (targets.length) {
      tab.checkSnapshot(snapshotId as string | undefined, targets.map(ref => tab.resolveRef(ref)));
      for (const key of ["target", "startTarget", "endTarget"]) {
        if (typeof params[key] === "string") params[key] = tab.resolveRef(params[key]);
      }
    }
    signal.throwIfAborted();
    const operation = pageOperations[call.name];
    const watch = tab.watch(operation);
    const abort = () => tab.invalidate();
    signal.addEventListener("abort", abort, { once: true });
    try {
      const tools = await tab.tools(signal);
      let response: BrowserToolResult;
      if (call.name === "browser_page_operation") {
        const op = call.args.operation;
        if ("selector" in op) op.selector = tab.resolveRef(op.selector);
        if ("destination" in op) op.destination = tab.resolveRef(op.destination);
        response = await tools.pageOperation(op, signal);
      } else if (call.name === "browser_navigate") {
        response = await tools.navigate(call.args, signal);
      } else {
        response = await tools.call(call.name === "browser_screenshot" ? "browser_take_screenshot" : call.name, params, signal);
      }
      signal.throwIfAborted();
      if (call.name === "browser_handle_dialog" && call.args.pageLabel)
        return {content: [{type: "text", text: "true"}]};
      if (call.name === "browser_snapshot" || call.name === "browser_find") {
        const partial = call.name === "browser_find" || call.args.target !== undefined;
        const text = response.content
          .flatMap((entry) => (entry.type === "text" ? [entry.text] : []))
          .join("\n");
        const snapshotId = tab.createSnapshot(text, partial);
        if (call.args.pageLabel) {
          for (const block of response.content) {
            if (block.type === "text") block.text = block.text.replace(/\[ref=((?:f\d+)?e\d+)\]/g, (_match, ref: string) => "[" + tab.alias(ref) + "]");
          }
        }
        response.content.unshift({
          type: "text",
          text: JSON.stringify({ tabId: tab.id, snapshotId }),
        });
      }
      if (call.name === "browser_screenshot")
        response.content = response.content.filter((entry) => entry.type === "image");
      if (!readOnlyOperations.has(operation)) {
        response.content.push({ type: "text", text: JSON.stringify({ receipt: watch.receipt() }) });
      }
      return response;
    } catch (error) {
      tab.invalidate();
      signal.throwIfAborted();
      throw error;
    } finally {
      watch.stop();
      signal.removeEventListener("abort", abort);
    }
  }
}
