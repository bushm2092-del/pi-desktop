import { rendererPlatform } from "@pi-desktop/platform/renderer";

/** 快捷键以规范化字符串保存，例如 "Mod+Shift+A"；Mod 在 macOS 上是 ⌘，其余平台是 Ctrl。 */
export type Binding = string;

const isMac = rendererPlatform.usesAppleKeyboard;

const punctuation: Record<string, string> = {
  Comma: ",",
  Period: ".",
  Slash: "/",
  Semicolon: ";",
  Quote: "'",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Minus: "-",
  Equal: "=",
  Backquote: "`",
  Space: "Space",
  Enter: "Enter",
  Escape: "Escape",
  Tab: "Tab",
  Backspace: "Backspace",
};

function keyName(code: string) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^F\d{1,2}$/.test(code)) return code;
  return punctuation[code];
}

/** 把按键事件转成绑定；只按下修饰键或不支持的键时返回 null。 */
export function bindingFromEvent(event: KeyboardEvent): Binding | null {
  const key = keyName(event.code);
  if (!key) return null;
  const mod = isMac ? event.metaKey : event.ctrlKey;
  if (!isMac && event.metaKey) return null;
  const parts = [
    mod && "Mod",
    isMac && event.ctrlKey && "Ctrl",
    event.altKey && "Alt",
    event.shiftKey && "Shift",
    key,
  ].filter(Boolean);
  return parts.join("+");
}

/** 全局快捷键必须带 ⌘/Ctrl，避免抢占普通输入。 */
export function isValidBinding(binding: Binding) {
  return binding.split("+").includes("Mod");
}

const macSymbols: Record<string, string> = { Mod: "⌘", Ctrl: "⌃", Alt: "⌥", Shift: "⇧" };
const macOrder = ["Ctrl", "Alt", "Shift", "Mod"];
const otherNames: Record<string, string> = { Mod: "Ctrl" };

/** 键帽上显示的各个部分。 */
export function bindingParts(binding: Binding): string[] {
  const [key = "", ...modifiers] = binding.split("+").reverse();
  const ordered = isMac
    ? macOrder.filter((name) => modifiers.includes(name)).map((name) => macSymbols[name]!)
    : ["Mod", "Alt", "Shift"].filter((name) => modifiers.includes(name)).map((name) => otherNames[name] ?? name);
  return isMac ? [ordered.join("") + key.toUpperCase()] : [...ordered, key.toUpperCase()];
}

export function formatBinding(binding: Binding) {
  return isMac ? bindingParts(binding).join("") : bindingParts(binding).join("+");
}
