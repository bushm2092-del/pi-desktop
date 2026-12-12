import { Collapsible } from "radix-ui";
import { cn } from "../../lib/utils";
import { Markdown } from "../markdown/markdown";
import { ReasoningIcon } from "../reasoning-icons/reasoning-icons";
import "../activity-row/activity-shimmer.css";
import "./reasoning-row.css";

interface ReasoningRowProps {
  label: string;
  waitingLabel?: string;
  text?: string;
  running?: boolean;
}

// DSH keeps the preview steady until a paragraph's first line has streamed in.
export function reasoningPreviewLine(text: string, running: boolean) {
  const paragraphs = text.trimStart().split(/\r?\n(?:[\t ]*\r?\n)+/);
  const line = (paragraph: string) => paragraph.split(/\r?\n/, 1)[0]!.trim();
  const preview = running
    ? paragraphs
        .map((paragraph, index) =>
          index < paragraphs.length - 1 || paragraph.includes("\n") ? line(paragraph) : "",
        )
        .findLast(Boolean)
    : line(paragraphs[0]!);
  return preview?.replaceAll("**", "") ?? "";
}

const headerClass = "flex min-w-0 items-center gap-2 text-start text-base text-tertiary";

export function ReasoningRow({ label, waitingLabel, text = "", running = false }: ReasoningRowProps) {
  const icon = <ReasoningIcon className={running ? "reasoning-spin" : undefined} />;
  if (!text.trim()) {
    return (
      <div className={headerClass} role={running ? "status" : undefined}>
        <span className="flex size-4 shrink-0 items-center justify-center">{icon}</span>
        <span className={running ? "activity-shimmer" : undefined}>
          {running ? (waitingLabel ?? label) : label}
        </span>
      </div>
    );
  }

  const preview = reasoningPreviewLine(text, running);
  return (
    <Collapsible.Root className="group/reasoning min-w-0">
      <Collapsible.Trigger
        className={cn(
          headerClass,
          "no-drag w-full cursor-interaction rounded-md hover:text-default focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden data-[state=open]:sticky data-[state=open]:top-0 data-[state=open]:z-10 data-[state=open]:bg-background",
        )}
      >
        <span className="flex size-4 shrink-0 items-center justify-center">{icon}</span>
        <span className={cn("shrink-0", running && "activity-shimmer")}>{label}</span>
        {preview ? (
          <span className="flex min-w-0 items-center gap-2 group-data-[state=open]/reasoning:hidden">
            <span className="size-0.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
            <span className={cn("truncate", running && "activity-shimmer")}>{preview}</span>
          </span>
        ) : null}
      </Collapsible.Trigger>
      <Collapsible.Content className="min-w-0 pt-1 ps-6">
        <Markdown streaming={running} className="text-secondary [--markdown-host-font-size:var(--text-sm)]">{text}</Markdown>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
