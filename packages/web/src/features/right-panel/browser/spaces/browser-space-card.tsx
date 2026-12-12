import { plural } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { cn } from "@pi-desktop/ui/lib/utils";
import type { ReactNode } from "react";
import { BrowserIcon } from "../../icons";
import { BrowserSpaceThumbnail } from "./browser-space-thumbnail";
import type { BrowserSpace } from "./group-spaces";

export function BrowserSpaceCard({
  space,
  source,
  onOpen,
}: {
  space: BrowserSpace;
  source: ReactNode;
  onOpen: () => void;
}) {
  const { t } = useLingui();
  const { state, page, pageCount, selected } = space;
  const title = page.title || page.history[page.index] || t`New tab`;
  const managed = page.space.kind === "managed";
  const name = managed ? state?.name || t`Task space` : title;
  const status = state?.completed
    ? t`Completed`
    : state?.ownership === "agentDelegatedToUser"
      ? t`Waiting for your input`
      : managed && state?.ownership !== "user"
        ? t`Agent is working`
        : t`User space`;

  return (
    <Button variant="ghost" radius="xl" selected={selected} asChild>
      <button
        className={cn(
          "grid h-auto min-w-0 grid-rows-[auto_1fr] gap-2 border-hairline border-default p-2 text-start",
          selected && "border-(--color-border-strong)",
        )}
        data-browser-space=""
        aria-current={selected || undefined}
        onClick={onOpen}
      >
        <BrowserSpaceThumbnail tab={page} />
        <span className="relative flex min-w-0 flex-col gap-1 px-1 pb-1">
          <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-default">
            <BrowserIcon className="shrink-0 text-tertiary" />
            <strong className="truncate font-semibold" title={name}>{name}</strong>
          </span>
          {managed && title !== name && (
            <span className="truncate text-xs text-secondary" title={title}>{title}</span>
          )}
          {source && (
            <span data-browser-space-source="" className="truncate text-sm text-secondary">{source}</span>
          )}
          <span className="mt-auto flex flex-wrap justify-between gap-x-2 pt-1 text-xs text-secondary">
            <span>{status}</span>
            <span>{plural(pageCount, { one: "# page", other: "# pages" })}</span>
          </span>
        </span>
      </button>
    </Button>
  );
}
