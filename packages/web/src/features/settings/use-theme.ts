import { useEffect } from "react";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { usePreferences } from "./preferences";

export function useTheme() {
  const preferences = usePreferences();
  const theme = preferences.isPlaceholderData ? undefined : preferences.data?.theme;
  useEffect(() => {
    if (theme) return rendererPlatform.applyTheme(theme);
  }, [theme]);
}
