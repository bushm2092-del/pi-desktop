import { useEffect } from "react";
import { usePreferences } from "../features/settings/preferences";
import { applyLocale, cacheLocalePreference, readLocalePreference } from "./locale";

export function useWorkspaceLocale() {
  const { data, isPlaceholderData } = usePreferences("local");
  const saved = isPlaceholderData ? undefined : data?.locale;

  useEffect(() => {
    const preference = saved ?? readLocalePreference();
    if (saved) cacheLocalePreference(saved);
    const apply = () => applyLocale(preference);
    apply();
    if (preference !== "system") return;
    window.addEventListener("languagechange", apply);
    return () => window.removeEventListener("languagechange", apply);
  }, [saved]);
}
