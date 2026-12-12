import type { ITheme } from "@xterm/xterm";

let canvas: CanvasRenderingContext2D | null = null;

/** CSS 变量可能是 lab()、color-mix() 等 xterm 不认识的写法，借 canvas 转成 rgb。 */
function resolveColor(element: HTMLElement, variable: string, fallback: string) {
  const probe = document.createElement("span");
  probe.style.color = `var(${variable}, ${fallback})`;
  element.append(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  canvas ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!canvas) return fallback;
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = "#000";
  canvas.fillStyle = computed;
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
  return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
}

/** 终端配色取自应用主题变量，主题切换后重新调用。 */
export function readTerminalTheme(element: HTMLElement): ITheme {
  const color = (variable: string, fallback: string) => resolveColor(element, variable, fallback);
  const foreground = color("--color-text", "#0d0d0d");
  const background = color("--color-surface", "#ffffff");
  return {
    background,
    foreground,
    cursor: foreground,
    cursorAccent: background,
    selectionBackground: color("--color-background-text-selection", "rgba(0, 100, 255, 0.25)"),
    black: foreground,
    brightBlack: color("--color-text-tertiary", "#8f8f8f"),
    red: color("--color-text-danger", "#e02e2a"),
    brightRed: color("--color-text-danger", "#e02e2a"),
    green: color("--color-text-success", "#04b84c"),
    brightGreen: color("--color-text-success", "#04b84c"),
    yellow: color("--color-text-warning", "#e25507"),
    brightYellow: color("--color-text-warning", "#e25507"),
    blue: color("--color-text-info", "#0285ff"),
    brightBlue: color("--color-text-info", "#0285ff"),
    magenta: color("--color-text-secondary", "#5d5d5d"),
    brightMagenta: color("--color-text-secondary", "#5d5d5d"),
    cyan: color("--color-text-info", "#0285ff"),
    brightCyan: color("--color-text-info", "#0285ff"),
    white: color("--color-text-secondary", "#5d5d5d"),
    brightWhite: color("--color-text", "#0d0d0d"),
  };
}
