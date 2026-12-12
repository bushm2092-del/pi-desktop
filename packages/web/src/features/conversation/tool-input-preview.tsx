import { useLingui } from "@lingui/react/macro";
import type { ToolActivity } from "@pi-desktop/protocol";
import { CodeBlock } from "@pi-desktop/ui/components/code-block";

export function ToolInputPreview({ input }: { input: NonNullable<ToolActivity["input"]> }) {
  const { t } = useLingui();
  const language = input.kind === "json" ? "JSON" : input.kind === "command" ? "Shell" : "Text";
  return (
    <div className="mt-2 min-w-0">
      <p className="mb-1 text-xs text-tertiary">
        {input.kind === "file" ? t`Content to write` : t`Tool input`}
      </p>
      <CodeBlock language={language} code={input.text} className="[&_[data-code-block-source]]:max-h-64" />
      {input.truncated ? (
        <p className="mt-1 text-xs text-tertiary">{t`Input preview was truncated`}</p>
      ) : null}
    </div>
  );
}
