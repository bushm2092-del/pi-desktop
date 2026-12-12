import { useEffect, useRef, useState } from "react";
import { Button } from "@pi-desktop/ui/components/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@pi-desktop/ui/components/dialog";
import { DiffView } from "@pi-desktop/ui/components/diff-view";
import { FileChangesCard } from "@pi-desktop/ui/components/file-changes-card";
import { Markdown } from "@pi-desktop/ui/components/markdown";
import { speakText } from "@pi-desktop/ui/lib/speak-text";
import { useCopyToClipboard } from "@pi-desktop/ui/lib/use-copy-to-clipboard";
import { AgentMessage } from "@pi-desktop/web/preview/agent-message";
import { CompactionNotice } from "@pi-desktop/web/preview/compaction-notice";
import { collectFileChanges } from "@pi-desktop/web/preview/file-changes";
import { parsePatch } from "@pi-desktop/web/preview/patch";
import { AssistantExampleSource } from "./assistant-example-source";
import {
  assistantMessageScenarios,
  assistantPreviewContent,
  assistantPreviewFiles,
} from "./assistant-message-scenarios";
import { AssistantMessageStreamExample, assistantMessageStream } from "./assistant-message-stream-example";

const fileChanges = collectFileChanges(assistantPreviewFiles);

function AssistantMessageCase({
  scenario: { label, elapsedMs, showFileChanges, compaction, ...scenario },
  createdAt,
}: {
  scenario: (typeof assistantMessageScenarios)[number];
  createdAt: number;
}) {
  const { copied, copy } = useCopyToClipboard();
  const [preview, setPreview] = useState<{
    path: string;
    patch?: string;
  } | null>(null);
  const previewTrigger = useRef<HTMLElement | null>(null);
  const previewContent = preview && assistantPreviewContent[preview.path];
  const text = scenario.blocks
    .flatMap((block) => (block.type === "markdown" ? [block.markdown] : []))
    .join("\n\n");
  const copyMessage = () => copy(text);
  const openPreview = (path: string, patch?: string) => {
    previewTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPreview({ path, patch });
  };

  return (
    <article id={`case-${scenario.id}`} className="min-w-0 scroll-mt-6 rounded-xl border border-default p-4">
      <h3 className="mb-3 text-sm font-medium text-secondary">{label}</h3>
      <AgentMessage
        {...scenario}
        hasFollowingContent={Boolean(compaction)}
        createdAt={createdAt}
        finishedAt={elapsedMs === undefined ? undefined : createdAt + elapsedMs}
        copied={copied}
        actions={{
          onCopy: text ? copyMessage : undefined,
          onReadAloud: text ? () => speakText(text) : undefined,
          menuItems: text
            ? [{ id: "copy-markdown", label: "复制 Markdown", onSelect: copyMessage }]
            : undefined,
          onPreviewFile: showFileChanges ? openPreview : undefined,
        }}
        afterContent={
          showFileChanges ? (
            <>
              <div id="assistant-message-preview" className="scroll-mt-6">
                <Button onClick={() => openPreview("docs/report.md")}>预览发布报告</Button>
              </div>
              <FileChangesCard
                files={fileChanges}
                onOpen={(path) =>
                  openPreview(path, assistantPreviewFiles.findLast((file) => file.path === path)?.patch)
                }
              />
            </>
          ) : undefined
        }
      />
      {compaction ? <CompactionNotice compaction={compaction} className="mt-6" /> : null}
      <AssistantExampleSource
        code={[
          'import { AgentMessage, type AgentMessageProps } from "@pi-desktop/web/preview/agent-message";',
          "",
          `const props = ${JSON.stringify(scenario, null, 2)} satisfies AgentMessageProps;`,
          "",
          "<AgentMessage {...props} />;",
        ].join("\n")}
      />
      {showFileChanges ? (
        <Dialog
          open={preview !== null}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
        >
          <DialogContent
            aria-describedby={undefined}
            className="w-[min(600px,calc(100dvw-32px))] p-5"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              previewTrigger.current?.focus();
            }}
          >
            {preview ? (
              <>
                <DialogTitle className="mb-3 pe-8 break-all">{preview.path}</DialogTitle>
                <DialogCloseButton />
                {preview.patch ? (
                  <DiffView
                    fileName={preview.path.slice(preview.path.lastIndexOf("/") + 1)}
                    lines={parsePatch(preview.patch)}
                  />
                ) : previewContent ? (
                  <Markdown>{previewContent}</Markdown>
                ) : null}
              </>
            ) : null}
          </DialogContent>
        </Dialog>
      ) : null}
    </article>
  );
}

export function AssistantMessageExample() {
  const createdAt = new Date().setHours(17, 24, 0, 0);
  const [liveStartedAt] = useState(Date.now);

  useEffect(() => {
    const target = window.location.hash.slice(1);
    if (
      target === "assistant-message" ||
      target === `case-${assistantMessageStream.id}` ||
      assistantMessageScenarios.some(({ id }) => `case-${id}` === target)
    ) {
      document.getElementById(target)?.scrollIntoView();
    }
  }, []);

  return (
    <div id="assistant-message" className="grid w-full min-w-0 scroll-mt-12 gap-4">
      <nav
        aria-label="Assistant Message 状态"
        className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-secondary"
      >
        {[assistantMessageStream, ...assistantMessageScenarios].map(({ id, label }) => (
          <a
            key={id}
            href={`#case-${id}`}
            className="underline decoration-current/30 underline-offset-3 hover:text-default"
          >
            {label}
          </a>
        ))}
      </nav>
      <AssistantMessageStreamExample />
      {assistantMessageScenarios.map((scenario) => (
        <AssistantMessageCase
          key={scenario.id}
          scenario={scenario}
          createdAt={scenario.status === "streaming" ? liveStartedAt : createdAt}
        />
      ))}
    </div>
  );
}
