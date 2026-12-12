import { useLingui } from "@lingui/react/macro";
import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { Kbd } from "@pi-desktop/ui/components/kbd";
import { SettingRow } from "../settings/settings-controls";
import { bindingParts } from "./keys";
import type { ShortcutId } from "./registry";
import { resolveBinding, useShortcutStore } from "./store";
import { useShortcutRecorder } from "./use-shortcut-recorder";

/** 一条快捷键：标题、说明，以及键帽、编辑和清除操作。 */
export function ShortcutRow({ action }: { action: { id: ShortcutId; title: string; description: string } }) {
  const { t } = useLingui();
  const overrides = useShortcutStore((state) => state.overrides);
  const setBinding = useShortcutStore((state) => state.setBinding);
  const reset = useShortcutStore((state) => state.reset);
  const recorder = useShortcutRecorder(action.id);
  const binding = resolveBinding(overrides, action.id);
  const customized = overrides[action.id] !== undefined;

  return (
    <SettingRow title={action.title} description={action.description}>
      <div className="flex flex-wrap items-center gap-1.5">
        {recorder.recording ? (
          <Kbd data-shortcut-recording className="h-7 text-default ring-1 ring-ring">
            {t`Press a new shortcut, or Esc to cancel`}
          </Kbd>
        ) : binding ? (
          bindingParts(binding).map((part) => (
            <Kbd key={part} className="h-7">
              {part}
            </Kbd>
          ))
        ) : (
          <span className="text-sm text-tertiary">{t`Not set`}</span>
        )}
        <IconButton
          size="2xs"
          aria-label={t`Edit shortcut: ${action.title}`}
          onClick={recorder.recording ? recorder.cancel : recorder.start}
        >
          <Pencil size={16} strokeWidth={1.5} />
        </IconButton>
        <span className="flex items-center gap-1">
          {customized ? (
            <IconButton
              size="2xs"
              aria-label={t`Restore default: ${action.title}`}
              onClick={() => reset(action.id)}
            >
              <RotateCcw size={16} strokeWidth={1.5} />
            </IconButton>
          ) : null}
          <IconButton
            size="2xs"
            aria-label={t`Clear shortcut: ${action.title}`}
            disabled={!binding}
            onClick={() => setBinding(action.id, null)}
          >
            <Trash2 size={16} strokeWidth={1.5} />
          </IconButton>
        </span>
      </div>
      {recorder.error ? (
        <p role="alert" className="mt-1 text-sm text-(--color-text-danger)">
          {recorder.error}
        </p>
      ) : null}
    </SettingRow>
  );
}
