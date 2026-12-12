import { i18n } from "@lingui/core";
import { localePreferenceSchema, type AppLocale, type LocalePreference } from "@pi-desktop/protocol";
import { messages as en } from "./locales/en/messages.po";
import { messages as zhCN } from "./locales/zh-CN/messages.po";

const catalogs = { en, "zh-CN": zhCN } satisfies Record<AppLocale, typeof en>;
const storageKey = "pi-desktop.locale";

export function resolveLocale(preference: LocalePreference): AppLocale {
  if (preference !== "system") return preference;
  for (const language of navigator.languages) {
    const base = language.split("-")[0]?.toLowerCase();
    if (base === "zh") return "zh-CN";
    if (base === "en") return "en";
  }
  return "en";
}

export function applyLocale(preference: LocalePreference) {
  const locale = resolveLocale(preference);
  document.documentElement.lang = locale;
  if (i18n.locale !== locale) i18n.loadAndActivate({ locale, messages: catalogs[locale] });
}

export function readLocalePreference(): LocalePreference {
  const initial = localePreferenceSchema.safeParse(
    document.querySelector<HTMLMetaElement>('meta[name="pi-locale"]')?.content,
  );
  try {
    return initial.data ?? localePreferenceSchema.safeParse(localStorage.getItem(storageKey)).data ?? "system";
  } catch {
    return initial.data ?? "system";
  }
}

export function cacheLocalePreference(preference: LocalePreference) {
  try {
    localStorage.setItem(storageKey, preference);
  } catch {
    // Storage can be disabled. The saved workspace preference still applies.
  }
}
