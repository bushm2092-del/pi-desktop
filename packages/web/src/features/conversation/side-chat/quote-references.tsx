import { InlineQuote } from "./inline-quote";
import { Fragment } from "react";
import { PromptReferenceContent } from "@/components/prompt-reference-content";
import { quotedParts } from "../../composer/input/composer-document";

export function QuoteReferences({ content }: { content: string }) {
  const { parts, tail } = quotedParts(content);
  return (
    <>
      {parts.map(({ prefix, quote }, index) => (
        <Fragment key={index}>
          <PromptReferenceContent text={prefix} />
          <InlineQuote quote={quote} />
        </Fragment>
      ))}
      <PromptReferenceContent text={tail} />
    </>
  );
}
