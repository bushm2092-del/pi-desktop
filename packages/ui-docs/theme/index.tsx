// 主题必须最先加载：它声明 @layer 顺序，后续组件的 CSS Module 才会落在正确的层里。
import "./theme.css";
import { useLayoutEffect } from "react";
import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { useDark } from "@rspress/core/runtime";
import { Layout as RspressLayout } from "@rspress/core/theme-original";
import { TooltipProvider } from "@pi-desktop/ui/components/tooltip";
import { messages } from "@pi-desktop/web/preview/messages.po";

const i18n = setupI18n({ locale: "zh-CN", messages: { "zh-CN": messages } });

export function Layout() {
  const dark = useDark();
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  return (
    <I18nProvider i18n={i18n}>
      <TooltipProvider>
        <RspressLayout />
      </TooltipProvider>
    </I18nProvider>
  );
}

export * from "@rspress/core/theme-original";
