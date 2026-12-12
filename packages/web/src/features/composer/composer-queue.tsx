import { useLingui } from "@lingui/react/macro";
import type { QueuedMessage } from "@pi-desktop/protocol";
import { Image, MessageSquareMore } from "lucide-react";
import { PromptReferenceContent } from "@/components/prompt-reference-content";

export function ComposerQueue({ messages }: { messages: readonly QueuedMessage[] }) {
  const { t } = useLingui();
  if (!messages.length) return null;

  return (
    <div
      data-composer-queue=""
      role="log"
      aria-label={t`Queued messages`}
      className="mx-3 -mb-2 rounded-t-2xl border border-default bg-surface-secondary pb-2"
    >
      <ul className="max-h-[min(11rem,24dvh)] divide-y divide-(--color-border-subtle) overflow-y-auto overscroll-contain">
        {messages.map(({ id, mode, text, images }) => (
          <li key={id} className="flex min-h-9 items-center gap-2 px-3 py-2 text-sm">
            <MessageSquareMore className="size-3.5 shrink-0 text-tertiary" aria-hidden="true" />
            <span dir="auto" className="min-w-0 flex-1 truncate text-default" title={text}>
              <PromptReferenceContent text={text} />
            </span>
            {images > 0 ? (
              <span
                className="flex shrink-0 items-center gap-1 text-xs text-tertiary"
                title={t`Attached images`}
              >
                <Image className="size-3.5" aria-hidden="true" />
                {images}
              </span>
            ) : null}
            <span className="shrink-0 text-xs text-tertiary">
              {mode === "steer" ? t`Steering` : t`Follow-up`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
