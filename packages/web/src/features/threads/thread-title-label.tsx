import { PromptReferenceContent } from "@/components/prompt-reference-content";

export function ThreadTitleLabel({ title }: { title: string }) {
  return <PromptReferenceContent text={title} />;
}
