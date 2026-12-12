import { useLingui } from "@lingui/react/macro";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Model, ThinkingLevel } from "@pi-desktop/protocol";
import { ComposerButton } from "@pi-desktop/ui/components/composer-button";
import { Popover, PopoverContent, PopoverTrigger } from "@pi-desktop/ui/components/popover";
import { ComposerChevronIcon } from "@/components/icons";
import { modelChoiceFor, useWorkspaceStore } from "../../workspace/store";
import { effortLabel, sameModel, useAutomaticModel, useModels } from "../models";
import type { SaveModelDefault } from "../use-model-defaults";
import { EffortControls } from "./effort-controls";
import { ModelListView } from "./model-list-view";

export interface ModelPickerHandle {
  open(focus: "model" | "thinking"): void;
}

export function ModelPicker({
  draftKey,
  projectId,
  threadId,
  saveDefault,
  savingDefault,
  ref,
}: {
  draftKey: string;
  projectId: string | null;
  threadId?: string;
  saveDefault?: SaveModelDefault;
  savingDefault?: boolean;
  ref?: Ref<ModelPickerHandle>;
}) {
  const { t, i18n } = useLingui();
  const [open, setOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const openTo = useRef<"model" | "thinking">("model");
  const { model, effort } = useWorkspaceStore((state) => modelChoiceFor(state, draftKey));
  const setChoice = useWorkspaceStore((state) => state.setModelChoice);
  const models = useModels(threadId);
  const automatic = useAutomaticModel(projectId, threadId);
  const selection = model ?? automatic.data ?? null;
  const selected = models.data?.find((item) => sameModel(selection, item));
  const modelName = selected?.name ?? model?.id ?? automatic.data?.name ?? t`Choose a model`;
  const defaultEffort =
    !threadId && selection && sameModel(automatic.data, selection) ? automatic.data?.thinkingLevel : null;
  const currentEffort = effort ?? defaultEffort ?? null;
  const visibleEffort =
    currentEffort && selected?.thinkingLevels.includes(currentEffort) ? currentEffort : null;

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) return;
    if (!models.isFetching) void models.refetch();
    if (!automatic.isFetching) void automatic.refetch();
  }

  useImperativeHandle(ref, () => ({
    open: (focus) => {
      openTo.current = focus;
      changeOpen(true);
    },
  }));

  function selectModel(next: Model) {
    if (savingDefault) return;
    if (saveDefault) {
      void saveDefault({ kind: "model", model: next }).then(
        () => setOpen(false),
        () => {},
      );
      return;
    }
    setChoice(draftKey, {
      model: sameModel(automatic.data, next) ? null : { provider: next.provider, id: next.id },
      effort: effort && next.thinkingLevels.includes(effort) ? effort : null,
    });
    setOpen(false);
  }

  function selectEffort(next: ThinkingLevel | null, selectedModel: Model) {
    if (savingDefault) return;
    if (saveDefault) {
      void saveDefault({ kind: "thinking", model: selectedModel, thinkingLevel: next }).catch(() => {});
      return;
    }
    setChoice(draftKey, { model, effort: next });
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <ComposerButton
          className="min-w-0 gap-1.5"
          aria-label={t`Choose a model`}
          title={modelName}
          data-model-selection-label={selected?.id}
        >
          <span className="truncate">{modelName}</span>
          {visibleEffort ? (
            <span className="shrink-0 text-tertiary">{i18n._(effortLabel[visibleEffort])}</span>
          ) : null}
          <ComposerChevronIcon data-mobile-model-chevron="" aria-hidden="true" className="hidden size-4 shrink-0" />
        </ComposerButton>
      </PopoverTrigger>
      <PopoverContent
        ref={content}
        side="top"
        align="end"
        aria-busy={savingDefault || undefined}
        className="flex max-h-(--radix-popover-content-available-height) flex-col"
        onOpenAutoFocus={(event) => {
          if (openTo.current !== "thinking") return;
          openTo.current = "model";
          const slider = content.current?.querySelector<HTMLElement>('[role="slider"]');
          if (slider) {
            event.preventDefault();
            slider.focus();
          }
        }}
      >
        <ModelListView
          selection={selection}
          models={models.data}
          loading={models.isFetching}
          error={models.error}
          onRetry={() => void models.refetch()}
          onSelect={selectModel}
        />
        {selected && selected.thinkingLevels.length > 1 ? (
          <EffortControls
            key={JSON.stringify([selected.provider, selected.id])}
            levels={selected.thinkingLevels}
            effort={visibleEffort}
            saving={savingDefault}
            onChange={(next) => selectEffort(next, selected)}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
