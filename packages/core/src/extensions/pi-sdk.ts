import type {
  AgentSession,
  ExtensionUIContext,
  KeybindingsManager,
  ReadonlyFooterDataProvider,
  Theme,
} from "@earendil-works/pi-coding-agent";
import type { EditorTheme } from "@earendil-works/pi-tui";

const sdk = import.meta.resolve("@earendil-works/pi-coding-agent");
const load = (file: string) => import(new URL(file, sdk).href);

// These implementations are shipped with Pi, but its top-level SDK exposes only the types.
export async function loadUiServices(session: AgentSession) {
  const [keys, themes, footer] = (await Promise.all([
    load("core/keybindings.js"),
    load("modes/interactive/theme/theme.js"),
    load("core/footer-data-provider.js"),
  ])) as [
    { KeybindingsManager: { create(): KeybindingsManager } },
    {
      getThemeByName: ExtensionUIContext["getTheme"];
      getAvailableThemesWithPaths: ExtensionUIContext["getAllThemes"];
      getEditorTheme(): EditorTheme;
    },
    {
      FooterDataProvider: new (cwd: string) => ReadonlyFooterDataProvider & {
        setAvailableProviderCount(n: number): void;
        setExtensionStatus(key: string, text?: string): void;
        dispose(): void;
      };
    },
  ];
  const getTheme = (name: string) =>
    session.resourceLoader.getThemes().themes.find((t) => t.name === name) ?? themes.getThemeByName(name);
  const getAllThemes = () => {
    const all = new Map(themes.getAvailableThemesWithPaths().map((t) => [t.name, t]));
    for (const t of session.resourceLoader.getThemes().themes)
      if (t.name) all.set(t.name, { name: t.name, path: t.sourcePath });
    return [...all.values()];
  };
  const initial = () => getTheme(session.settingsManager.getTheme() ?? "dark") ?? getTheme("dark")!;
  let current = initial();
  const theme = new Proxy(current, {
    get(_target, key) {
      const value = Reflect.get(current, key);
      return typeof value === "function" ? value.bind(current) : value;
    },
  });
  return {
    session,
    theme,
    getTheme,
    getAllThemes,
    keys: keys.KeybindingsManager.create(),
    editorTheme: themes.getEditorTheme(),
    footer: () => {
      const data = new footer.FooterDataProvider(session.sessionManager.getCwd());
      data.setAvailableProviderCount(new Set(session.modelRuntime.getAvailableSnapshot().map((m) => m.provider)).size);
      return data;
    },
    setTheme(value: string | Theme) {
      const next = typeof value === "string" ? getTheme(value) : value;
      if (!next) return { success: false, error: "Unknown Pi theme: " + value };
      current = next;
      if (typeof value === "string") session.settingsManager.setTheme(value);
      return { success: true };
    },
  };
}
export type UiServices = Awaited<ReturnType<typeof loadUiServices>>;
