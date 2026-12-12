import { useState } from "react";
import { Markdown, type MarkdownFileTarget } from "@pi-desktop/ui/components/markdown";
import { FileEntryIcon } from "@pi-desktop/web/preview/file-entry-icon";
import { Example } from "@ui-docs/example";
import { markdownSample } from "@ui-docs/markdown-sample";

export default function MarkdownExample() {
  const [file, setFile] = useState<MarkdownFileTarget>();
  return (
    <Example>
      <Markdown>{markdownSample}</Markdown>
      <Markdown fileLinks={{ onOpen: setFile, renderIcon: ({ path }) => <FileEntryIcon name={path} directory={false} /> }}>
        {"[`markdown.tsx`](packages/ui/src/components/markdown/markdown.tsx#L171) · [`utils.ts`](packages/ui/src/lib/utils.ts) · [`variables.css`](packages/ui/src/theme/variables.css)\n\n[开发约定](./AGENTS.md) · [GitHub](https://github.com/)"}
      </Markdown>
      {file && <output className="block text-secondary">{file.path}{file.location && `:${file.location.line}`}</output>}
    </Example>
  );
}
