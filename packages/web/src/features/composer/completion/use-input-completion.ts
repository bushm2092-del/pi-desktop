import { useLingui } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import type { ProjectFilesScope } from "../../files/project-file-search";
import { maskEditorMentions } from "../input/composer-document";
import type { ComposerCursor } from "../input/composer-input";
import type { CompletionItem } from "./completion-menu";
import { inputToken, type InputToken } from "./input-token";
import { useFileCompletion } from "./use-file-completion";

type CommandItem = Extract<CompletionItem, { kind: "command" }>;

function completionToken({ value, start, end, skillStart }: ComposerCursor) {
  const token = inputToken(maskEditorMentions(value), start, end);
  if (token?.kind === "command" && token.start === skillStart) return;
  return token;
}

export function useInputCompletion({
  scope,
  editorKey,
  hasFileScope,
  commands,
  onPick,
}: {
  scope: ProjectFilesScope;
  editorKey: string;
  hasFileScope: boolean;
  commands: CommandItem[];
  onPick(item: CompletionItem, token: InputToken, activate: boolean): void;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const id = useId();
  const [cursor, setCursor] = useState<{ token: InputToken; editorKey: string }>();
  const [highlight, setHighlight] = useState({ token: "", index: 0 });
  const [dismissed, setDismissed] = useState("");
  const token = cursor?.editorKey === editorKey ? cursor.token : undefined;
  const tokenKey = token ? JSON.stringify([token.kind, token.start, token.query, editorKey]) : "";
  const open = !!token && tokenKey !== dismissed;
  const commandOpen = open && token.kind === "command";
  const skillOnly = open && (token.kind === "command" ? !token.leading : token.query.startsWith("skill:"));
  const fileOpen = open && token.kind === "file" && !skillOnly;
  const resources = useQuery({
    queryKey: ["composer-commands", scope.projectId, scope.threadId],
    queryFn: () => rpc.request("composer.commands", scope),
    enabled: commandOpen || skillOnly,
    staleTime: 0,
  });
  const files = useFileCompletion(hasFileScope ? scope : undefined, fileOpen ? token.query : undefined);
  const dynamic: CommandItem[] = (resources.data ?? [])
    .filter(({ name }) => !commands.some((command) => command.name === name))
    .map((command) => ({ ...command, kind: "command" }));
  const needle = token?.query.toLocaleLowerCase() ?? "";
  const items: CompletionItem[] =
    commandOpen || skillOnly
      ? [...commands, ...dynamic]
          .filter(({ name }) => !skillOnly || name.startsWith("skill:"))
          .filter(
            ({ name, description }) =>
              name.toLocaleLowerCase().includes(needle) || description.toLocaleLowerCase().includes(needle),
          )
          .sort(
            (left, right) =>
              Number(right.name.toLocaleLowerCase().startsWith(needle)) -
              Number(left.name.toLocaleLowerCase().startsWith(needle)),
          )
      : fileOpen
        ? files.items.map((file) => ({ ...file, kind: "file" }))
        : [];
  const active = highlight.token === tokenKey ? Math.min(highlight.index, items.length - 1) : 0;
  const setActive = (index: number) => setHighlight({ token: tokenKey, index });
  const pick = (item: CompletionItem, activate: boolean) => {
    if (!token) return;
    setDismissed(tokenKey);
    onPick(item, token, activate);
  };
  const status =
    commandOpen || skillOnly
      ? resources.error && items.length === 0
        ? errorMessage(resources.error)
        : items.length === 0 && !resources.isPending
          ? t`No matching commands`
          : undefined
      : !hasFileScope
        ? t`Choose a project to reference files`
        : files.error
          ? errorMessage(files.error)
          : files.pending
            ? t`Loading…`
            : items.length === 0
              ? t`No matching files`
              : undefined;

  return {
    id,
    open,
    label: commandOpen || skillOnly ? t`Commands` : t`Reference project files`,
    items,
    active,
    status,
    setActive,
    pick,
    syncCursor: (input?: ComposerCursor) => {
      const token = input && completionToken(input);
      setCursor(token ? { token, editorKey } : undefined);
      if (!token) setDismissed("");
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (!open) return false;
      const { key, shiftKey, altKey, ctrlKey, metaKey } = event;
      if (shiftKey || altKey || ctrlKey || metaKey) return false;
      if (key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setDismissed(tokenKey);
      } else if (items.length && (key === "ArrowUp" || key === "ArrowDown")) {
        event.preventDefault();
        setActive((active + (key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
      } else if (items.length && (key === "Tab" || key === "Enter")) {
        event.preventDefault();
        pick(items[active], key === "Enter");
      } else if ((fileOpen || resources.isPending) && key === "Enter") {
        event.preventDefault();
      } else {
        return false;
      }
      return true;
    },
  };
}
