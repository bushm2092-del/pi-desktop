import { randomUUID } from "node:crypto";
import {
  CombinedAutocompleteProvider,
  type AutocompleteProvider,
  type AutocompleteSuggestions,
} from "@earendil-works/pi-tui";
import type { ExtensionUIContext } from "@earendil-works/pi-coding-agent";
import type { UiServices } from "./pi-sdk.js";

export class DesktopCompletion {
  private controller?: AbortController;
  private provider?: AutocompleteProvider;
  private batch?: { id: string; lines: string[]; line: number; col: number; result: AutocompleteSuggestions };
  constructor(private services: UiServices) {}
  get current() {
    if (this.provider) return this.provider;
    const { session } = this.services;
    const commands = session.extensionRunner
      .getRegisteredCommands()
      .map((cmd) => ({ ...cmd, name: cmd.invocationName }));
    return new CombinedAutocompleteProvider(commands, session.sessionManager.getCwd());
  }
  add(factory: Parameters<ExtensionUIContext["addAutocompleteProvider"]>[0]) {
    this.cancel();
    this.provider = factory(this.current);
  }
  cancel() {
    this.controller?.abort();
    this.batch = undefined;
  }
  async suggest(text: string, cursor: number, force: boolean) {
    this.cancel();
    const provider = this.provider;
    if (!provider || cursor > text.length) return null;
    const controller = (this.controller = new AbortController());
    const lines = text.split("\n");
    const before = text.slice(0, cursor).split("\n");
    const line = before.length - 1,
      col = before[line].length;
    try {
      const result = await provider.getSuggestions(lines, line, col, { signal: controller.signal, force });
      if (controller.signal.aborted || !result?.items.length) return null;
      const id = randomUUID();
      this.batch = { id, lines, line, col, result };
      return { id, items: result.items.slice(0, 80).map(({ label, description }) => ({ label, description })) };
    } catch (e) {
      if (controller.signal.aborted) return null;
      throw e;
    }
  }
  apply(id: string, index: number) {
    const b = this.batch;
    if (!this.provider || !b || b.id !== id || !b.result.items[index]) return null;
    this.batch = undefined;
    const { lines, cursorLine, cursorCol } = this.provider.applyCompletion(
      b.lines,
      b.line,
      b.col,
      b.result.items[index],
      b.result.prefix,
    );
    if (cursorLine < 0 || cursorLine >= lines.length || cursorCol < 0 || cursorCol > lines[cursorLine].length)
      return null;
    return {
      text: lines.join("\n"),
      cursor: lines.slice(0, cursorLine).reduce((n, line) => n + line.length + 1, 0) + cursorCol,
    };
  }
}
