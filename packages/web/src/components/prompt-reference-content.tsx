import { Fragment } from "react";
import { parsePromptReferenceText } from "@pi-desktop/protocol";
import { ChatReference, referenceAppearance } from "./chat-reference";

export function PromptReferenceContent({ text: content }: { text: string }) {
  const { text, mentions } = parsePromptReferenceText(content);
  let cursor = 0;
  const parts = mentions.map((mention) => {
    const prefix = text.slice(cursor, mention.from);
    cursor = mention.to;
    return (
      <Fragment key={mention.from}>
        {prefix}
        <ChatReference {...referenceAppearance(mention)} />
      </Fragment>
    );
  });
  return (
    <>
      {parts}
      {text.slice(cursor)}
    </>
  );
}
