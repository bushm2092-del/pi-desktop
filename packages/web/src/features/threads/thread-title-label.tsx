import { useLingui } from "@lingui/react/macro";
import { PromptReferenceContent } from "@/components/prompt-reference-content";
import { BoardIcon } from "../session-board/board-button";

export function ThreadTaskIcon() {
  const { t } = useLingui();
  return (
    <span role="img" aria-label={t`Tasks`} className="inline-flex shrink-0 align-middle text-secondary">
      <BoardIcon />
    </span>
  );
}

export function ThreadTitleLabel({ title }: { title: string }) {
  return <PromptReferenceContent text={title} />;
}
