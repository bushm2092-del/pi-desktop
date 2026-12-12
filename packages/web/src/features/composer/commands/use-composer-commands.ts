import { useLingui } from "@lingui/react/macro";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type RefObject } from "react";
import { exportFormatSchema } from "@pi-desktop/protocol";
import { useCopyToClipboard } from "@pi-desktop/ui/lib/use-copy-to-clipboard";
import { useExportThread } from "../../conversation/export-thread";
import { useRemoteHosts } from "../../remote/remote-hosts";
import { useRpc } from "../../rpc/rpc-provider";
import { threadsKey } from "../../threads/queries";
import { modelChoiceFor, useWorkspaceStore, type SettingsSection } from "../../workspace/store";
import { sameModel } from "../models";
import type { SaveModelDefault } from "../use-model-defaults";
import type { ModelPickerHandle } from "../model-picker";
import type { CommandDialog } from "./command-dialogs";
import { slashCommands } from "./catalog";

export function useComposerCommands({
  draftKey,
  projectId,
  threadId,
  picker,
  saveDefault,
}: {
  draftKey: string;
  projectId: string | null;
  threadId?: string;
  picker: RefObject<ModelPickerHandle | null>;
  saveDefault?: SaveModelDefault;
}) {
  const { t, i18n } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const exportThread = useExportThread();
  const { copied, copy } = useCopyToClipboard();
  const [dialog, setDialog] = useState<CommandDialog | "trust">();
  const [compacting, setCompacting] = useState(false);
  const commands = slashCommands
    .filter((command) => (!command.thread || threadId) && (!command.project || projectId !== null))
    .map((command) => ({
      kind: "command" as const,
      name: command.name,
      icon: command.icon,
      argumentHint: command.argumentHint,
      description: i18n._(command.description),
      builtin: true,
    }));

  async function execute(name: string, args: string) {
    const command = slashCommands.find((candidate) => candidate.name === name);
    if (!command) return false;
    if (command.thread && !threadId) throw new Error(t`Open a chat to use this command`);
    if (command.project && projectId === null) throw new Error(t`Choose a project first`);
    const state = useWorkspaceStore.getState();
    const revision = useRemoteHosts.getState().revision;
    const isCurrent = () => revision === useRemoteHosts.getState().revision;
    const settings = (settingsSection: SettingsSection) => state.set({ settingsOpen: true, settingsSection });
    const choice = modelChoiceFor(state, draftKey);

    switch (name) {
      case "settings":
        settings("general");
        break;
      case "login":
      case "logout":
        settings("models");
        break;
      case "mcp":
        settings("integrations");
        break;
      case "trust":
        setDialog("trust");
        break;
      case "hotkeys":
        settings("shortcuts");
        break;
      case "new":
        if (threadId) await rpc.request("threads.replace", {threadId});
        else state.startNewChat(projectId);
        break;
      case "resume":
        state.set({ searchOpen: true, resumeFrom: threadId });
        break;
      case "reload":
        if (threadId) await rpc.request("threads.reload", { threadId });
        await Promise.all(
          ["composer-commands", "skills", "mcp", "models", "model-providers"].map((key) =>
            cache.invalidateQueries({ queryKey: [key] }),
          ),
        );
        break;
      case "model": {
        if (!args) {
          picker.current?.open("model");
          break;
        }
        const catalog = await rpc.request("models.list", { threadId });
        const needle = args.toLocaleLowerCase();
        const model =
          catalog.find((entry) => `${entry.provider}/${entry.id}`.toLocaleLowerCase() === needle) ??
          singleMatch(
            catalog.filter(
              (entry) => entry.id.toLocaleLowerCase() === needle || entry.name.toLocaleLowerCase() === needle,
            ),
          );
        if (!model) throw new Error(t`Choose a model by its full provider/model ID`);
        if (!isCurrent()) break;
        if (saveDefault) await saveDefault({ kind: "model", model });
        else
          state.setModelChoice(draftKey, {
            model: { provider: model.provider, id: model.id },
            effort: choice.effort && model.thinkingLevels.includes(choice.effort) ? choice.effort : null,
          });
        break;
      }
      case "thinking": {
        if (!args) {
          picker.current?.open("thinking");
          break;
        }
        const model = choice.model
          ? (await rpc.request("models.list", { threadId })).find((entry) => sameModel(choice.model, entry))
          : threadId
            ? await rpc.request("threads.model", { threadId })
            : await rpc.request("models.default", { projectId });
        const effort = model?.thinkingLevels.find((level) => level === args.toLocaleLowerCase());
        if (!effort && args !== "auto")
          throw new Error(t`Choose a reasoning level supported by the selected model`);
        if (!isCurrent()) break;
        if (saveDefault && model) await saveDefault({ kind: "thinking", model, thinkingLevel: effort ?? null });
        else state.setModelChoice(draftKey, { model: choice.model, effort: effort ?? null });
        break;
      }
      case "name":
        if (args) {
          await rpc.request("threads.update", { id: threadId!, title: args });
          void cache.invalidateQueries({ queryKey: threadsKey });
        } else setDialog("name");
        break;
      case "session":
      case "tree":
      case "fork":
        setDialog(name);
        break;
      case "clone": {
        const copy = await rpc.request("threads.clone", { threadId: threadId! });
        await cache.invalidateQueries({ queryKey: threadsKey });
        if (copy && isCurrent()) state.openThread(copy.id);
        break;
      }
      case "compact":
        setCompacting(true);
        try {
          await rpc.request("threads.compact", { threadId: threadId!, instructions: args || undefined });
        } finally {
          setCompacting(false);
        }
        break;
      case "copy": {
        const messages = await rpc.request("threads.messages", { threadId: threadId! });
        const reply = messages.findLast(
          (item) => item.role === "assistant" && item.status === "done" && item.content,
        );
        if (!reply) throw new Error(t`There is no assistant reply to copy`);
        if (isCurrent()) await copy(reply.content);
        break;
      }
      case "export": {
        if (!args) {
          setDialog("export");
          break;
        }
        const format = exportFormatSchema.safeParse(args.toLowerCase());
        if (!format.success) throw new Error(t`Choose HTML, JSONL, or Markdown for export`);
        return exportThread(threadId!, format.data).then(() => true);
      }
    }
    return true;
  }

  return {
    commands,
    execute,
    dialog,
    copied,
    compacting,
    isBuiltin: (name: string) => slashCommands.some((command) => command.name === name),
    closeDialog: () => setDialog(undefined),
    stopCompaction: () => (threadId ? rpc.request("chat.stop", { threadId }) : Promise.resolve()),
  };
}

function singleMatch<T>(items: T[]) {
  return items.length === 1 ? items[0] : undefined;
}
