import { CURSOR_MARKER, TuiMainScreen, type Terminal, type Component } from "@earendil-works/pi-tui";

// The web client owns the display. Pi owns focus, keyboard dispatch and overlay layout.
export class PiScreen extends TuiMainScreen {
  private send = (_data: string) => {};
  private started = false;
  private size = { columns: 80, rows: 24 };

  constructor(
    private readonly refresh: () => void,
    title: (value: string) => void,
  ) {
    const noop = () => {};
    const terminal: Terminal = {
      get columns() {
        return screen.size.columns;
      },
      get rows() {
        return screen.size.rows;
      },
      start: (input) => {
        screen.send = input;
      },
      stop: () => {
        screen.send = noop;
      },
      drainInput: async () => {},
      kittyProtocolActive: false,
      setTitle: title,
      setProgress: noop,
      setProgramStatus: noop,
      write: noop,
      hideCursor: noop,
      showCursor: noop,
      clearScreen: noop,
      clearLine: noop,
      clearFromCursor: noop,
      moveBy: noop,
    };
    // The SDK constructor may consult the dimensions before the first frame.
    const screen = { size: { columns: 80, rows: 24 }, send: (_data: string) => {} };
    super(terminal);
    this.size = screen.size;
    this.send = (data) => screen.send(data);
  }

  mount() {
    if (!this.started) {
      this.started = true;
      this.start();
    }
    return this;
  }

  resize(columns: number, rows: number) {
    if (columns === this.size.columns && rows === this.size.rows) return;
    Object.assign(this.size, { columns, rows });
    this.invalidate();
    this.requestRender();
  }

  input(data: string) {
    this.send(data);
    this.requestRender();
  }

  clean(line: string) {
    // Resolve Pi's APC cursor markers before removing OSC links and terminal metadata.
    return this.resolveFakeCursor(line)
      .replaceAll(CURSOR_MARKER, "")
      .replace(/\x1b(?:\]|_)[^\x07\x1b]*(?:\x07|\x1b\\)/g, "");
  }

  frame(component?: Component) {
    const { columns, rows } = this.size;
    const base = component ? [...component.render(columns)] : [];
    const lines = this.hasOverlay() ? this.compositeOverlays(base, columns, rows) : base;
    return lines.slice(-rows).map((line) => this.clean(line));
  }

  protected override doRender() {
    this.refresh();
  }

  dispose() {
    if (this.started) this.stop();
    this.started = false;
    this.stopped = true;
    this.clear();
  }
}
