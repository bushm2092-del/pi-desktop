import { useLingui } from "@lingui/react/macro";
import { File } from "lucide-react";
import { createContext, useState, type ReactNode } from "react";
import { cn } from "../../lib/utils";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../context-menu/context-menu";
import type { MarkdownFileTarget } from "./file-link";
import { nodeText } from "./text";

export interface MarkdownFileLinks {
  onOpen(target: MarkdownFileTarget): void;
  renderIcon?(target: MarkdownFileTarget): ReactNode;
  renderActions?(target: MarkdownFileTarget): ReactNode;
}

export const MarkdownFileLinksContext = createContext<MarkdownFileLinks | undefined>(undefined);

export function MarkdownFileMention({
  target,
  files,
  className,
  title,
  children,
}: {
  target: MarkdownFileTarget;
  files: MarkdownFileLinks;
  className: string;
  title?: string;
  children: ReactNode;
}) {
  const { t } = useLingui();
  const [menuOpen, setMenuOpen] = useState(false);
  const open = () => files.onOpen(target);

  return (
    <ContextMenu onOpenChange={setMenuOpen}>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          className={cn(className, "inline max-w-full cursor-interaction bg-transparent p-0 text-start align-baseline text-inherit")}
          data-inline-mention-interactive=""
          title={title ?? target.path}
          onClick={open}
        >
          {children}
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={open}>{t`Open file`}</ContextMenuItem>
        {menuOpen && files.renderActions?.(target)}
      </ContextMenuContent>
    </ContextMenu>
  );
}

export function MarkdownFileLineLabel({ line, label }: { line: number; label: ReactNode }) {
  const { t } = useLingui();
  const alreadyLabeled = new RegExp(`(?:\\(line\\s+${line}\\)|[（(]第\\s*${line}\\s*行[）)])\\s*$`, "iu");
  if (alreadyLabeled.test(nodeText(label))) return null;
  return <>{" "}<span className="whitespace-nowrap">{t`(line ${line})`}</span></>;
}

export function MarkdownFileIcon() {
  return <File aria-hidden="true" className="size-(--control-icon-size-xs)" />;
}
