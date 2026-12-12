import { useLingui } from "@lingui/react/macro";
import { Globe } from "lucide-react";
import { Button } from "@pi-desktop/ui/components/button";
import { ExternalLinkIcon } from "@pi-desktop/ui/components/icons";


interface BrowserBlockedProps {
  host: string;
  message: string;
  onOpenExternal: () => void;
}

/** 页面不允许被嵌入或无法加载时的提示。 */
export function BrowserBlocked({ host, message, onOpenExternal }: BrowserBlockedProps) {
  const { t } = useLingui();
  return (
    <div role="alert" className="flex size-full flex-col items-center justify-center gap-3 px-6 text-center">
      <Globe size={28} className="text-tertiary" aria-hidden="true" />
      <p className="text-base text-default">{t`Can't display this page here`} {host}</p>
      <p className="max-w-sm text-sm text-secondary">{message}</p>
      <Button size="sm" onClick={onOpenExternal}>
        <ExternalLinkIcon />
        {t`Open in external browser`}
      </Button>
    </div>
  );
}
