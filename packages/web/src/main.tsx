// 主题必须最先加载：它声明 @layer 顺序，后续组件的 CSS Module 才会落在正确的层里。
import "./index.css";
import { StrictMode, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { App } from "./app";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { revealWorkspace } from "./features/startup/reveal-workspace";
import { applyLocale, readLocalePreference } from "./i18n/locale";
import "./features/shell/mobile-workspace.css";
import "./features/composer/mobile-composer.css";

const pairing = rendererPlatform.initialize();
if (rendererPlatform.kind === "mobile") document.title = "Pi Mobile";
applyLocale(readLocalePreference());

function Workspace() {
  useLayoutEffect(revealWorkspace, []);

  return <App initialPairing={pairing} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider i18n={i18n}>
      <Workspace />
    </I18nProvider>
  </StrictMode>,
);
