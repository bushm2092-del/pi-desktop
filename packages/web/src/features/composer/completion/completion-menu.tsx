import { useLayoutEffect } from "react";
import { Terminal } from "lucide-react";
import type { CommandIcon } from "../commands/catalog";
import { SkillIcon } from "@pi-desktop/ui/components/icons";
import { MenuList, MenuOption } from "@pi-desktop/ui/components/menu-list";
import { FileEntryIcon } from "../../right-panel/files/file-entry-icon";
import { skillLabel } from "@/components/chat-reference";

export type CompletionItem =
  | {
      kind: "command";
      name: string;
      description: string;
      argumentHint?: string;
      argumentValue?: string;
      suggestion?: number;
      builtin?: boolean;
      icon?: CommandIcon;
    }
  | { kind: "file"; name: string; path: string; relativePath: string; directory: boolean };

export function CompletionMenu({
  id,
  label,
  items,
  active,
  status,
  onHighlight,
  onPick,
}: {
  id: string;
  label: string;
  items: CompletionItem[];
  active: number;
  status?: string;
  onHighlight(index: number): void;
  onPick(item: CompletionItem): void;
}) {
  useLayoutEffect(() => {
    document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [id, active]);
  return (
    <MenuList
      listId={id}
      label={label}
      status={status}
      className="absolute inset-x-0 bottom-full mx-0 mb-2 w-full max-h-[min(var(--max-height-suggestion-menu,20rem),45dvh)] max-w-none"
    >
      {items.map((item, index) => {
        const label = item.kind === "command" ? skillLabel(item.name) : undefined;
        const Icon = item.kind === "command" ? (item.icon ?? (label ? SkillIcon : Terminal)) : undefined;
        const description =
          item.kind === "command" ? item.description : item.relativePath === item.name ? undefined : item.relativePath;
        return (
          <MenuOption
            key={
              item.kind === "command"
                ? item.suggestion !== undefined
                  ? "plugin:" + item.suggestion
                  : (item.argumentValue ?? item.name)
                : item.path
            }
            id={`${id}-${index}`}
            active={index === active}
            icon={
              item.kind === "file" ? (
                <FileEntryIcon name={item.name} directory={item.directory} />
              ) : (
                Icon && (
                  <Icon
                    aria-hidden="true"
                    className="size-4 text-secondary [&[viewBox='0_0_16_16']]:stroke-1"
                    strokeWidth={1.5}
                  />
                )
              )
            }
            description={description}
            shortcut={item.kind === "command" ? item.argumentHint : undefined}
            onMouseEnter={() => onHighlight(index)}
            onClick={() => onPick(item)}
          >
            {label ?? item.name}
          </MenuOption>
        );
      })}
    </MenuList>
  );
}
