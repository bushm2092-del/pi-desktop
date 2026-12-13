import { useLingui } from "@lingui/react/macro";
import { reviewConfigSchema, type ReviewConfig } from "@pi-desktop/protocol";
import { Input } from "@pi-desktop/ui/components/input";
import { Select } from "@pi-desktop/ui/components/select";
import { useModels, sameModel } from "../composer/models";

export function useReviewModes() {
  const { t } = useLingui();
  return {
    manual: t`Manual status`,
    human: t`Human review`,
    assist: t`AI recommendation`,
    auto: t`Automatic AI review`,
  };
}

export function ReviewFields({
  value,
  onChange,
  disabled,
}: {
  value: ReviewConfig;
  onChange: (value: ReviewConfig) => void;
  disabled: boolean;
}) {
  const { t } = useLingui();
  const modes = useReviewModes();
  const ai = value.mode === "assist" || value.mode === "auto";
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Select
          aria-label={t`Review mode`}
          disabled={disabled}
          value={value.mode}
          options={reviewConfigSchema.shape.mode.options.map((mode) => ({ value: mode, label: modes[mode] }))}
          onValueChange={(mode) => onChange({ ...value, mode: reviewConfigSchema.shape.mode.parse(mode) })}
        />
        {ai && <ReviewerModel value={value} disabled={disabled} onChange={onChange} />}
      </div>
      {value.mode !== "manual" && (
        <Input
          maxLength={4000}
          disabled={disabled}
          aria-label={t`Acceptance criteria`}
          placeholder={t`Acceptance criteria (optional)`}
          value={value.criteria ?? ""}
          onChange={(e) => onChange({ ...value, criteria: e.target.value })}
        />
      )}
      {ai && (
        <p className="text-xs leading-relaxed text-secondary">
          {t`The reviewer can inspect chat history, images, tool results and project files. Include a page URL for browser checks.`}{" "}
          {value.mode === "auto"
            ? t`Low-risk tasks can be approved or sent back for up to three fixes automatically.`
            : t`You decide whether to approve or request changes.`}
        </p>
      )}
    </div>
  );
}

function ReviewerModel({ value, onChange, disabled }: Parameters<typeof ReviewFields>[0]) {
  const { t } = useLingui();
  const { data = [] } = useModels();
  const selected = data.findIndex((m) => sameModel(value.model, m));
  return (
    <Select
      disabled={disabled}
      aria-label={t`Review model`}
      value={value.model && selected < 0 ? "missing" : String(selected)}
      options={[
        { value: "-1", label: t`Same as task model` },
        ...(value.model && selected < 0 ? [{ value: "missing", label: value.model.id }] : []),
        ...data.map((m, i) => ({ value: String(i), label: m.name + " · " + m.provider })),
      ]}
      onValueChange={(key) => {
        if (key === "missing") return;
        const model = data[Number(key)];
        onChange({ ...value, model: model ? { provider: model.provider, id: model.id } : undefined });
      }}
    />
  );
}
