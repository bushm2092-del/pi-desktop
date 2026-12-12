import { useLingui } from "@lingui/react/macro";
import type { ReactNode } from "react";
import { Button } from "@pi-desktop/ui/components/button";
import type { ToolActivity } from "@pi-desktop/protocol";
import { ActivityRow } from "@pi-desktop/ui/components/activity-row";
import { DiffStat } from "@pi-desktop/ui/components/diff-stat";
import { DiffView } from "@pi-desktop/ui/components/diff-view";
import { ShellBlock } from "@pi-desktop/ui/components/shell-block";
import { toolFileName } from "./activity-summary";
import { parsePatch } from "./patch";
import { CodemodeRow } from "./codemode-row";
import { ToolActivityIcon } from "./tool-icons";
import { ToolInputPreview } from "./tool-input-preview";

function FileName({ path }: { path: string }) {
  return (
    <span title={path} className="underline decoration-dotted decoration-[0.5px] underline-offset-2">
      {toolFileName(path)}
    </span>
  );
}

function Label({ children }: { children: ReactNode }) {
  return (
    <span className="text-secondary/80 group-focus/activity:text-inherit group-hover/activity:text-inherit">
      {children}
    </span>
  );
}

/** 一次工具调用的明细行：按工具类型显示命令、读取、编辑、搜索等，能展开的行展开后显示输出或 diff。 */
export function ToolRow({
  tool,
  onPreview,
  calls,
  callCount = 0,
}: {
  tool: ToolActivity;
  onPreview?: (path: string, patch?: string) => void;
  /** 这次调用发起的嵌套调用，已按时间线渲染。 */
  calls?: ReactNode;
  callCount?: number;
}) {
  const { t } = useLingui();
  const { name, path, command, output, patch, diff, status, input } = tool;
  const running = status === "running";
  const activity = { icon: <ToolActivityIcon name={name} />, running };
  const suffix = status === "failed" ? t`Failed` : status === "interrupted" ? t`Interrupted` : null;
  const searchLabels: Partial<Record<string, string>> = { grep: t`Searched`, find: t`Found`, ls: t`Listed` };
  const searchLabel = searchLabels[name];
  const trailing = diff ? <DiffStat added={diff.added} removed={diff.removed} /> : undefined;
  const suffixNode = suffix ? <span className="text-(--color-text-danger)"> {suffix}</span> : null;
  const preview =
    path && onPreview && status === "done" ? (
      <Button className="mt-2" onClick={() => onPreview(path, patch)}>
        {patch ? t`View changes in split view` : t`View file in split view`}
      </Button>
    ) : undefined;

  if (status === "preparing") {
    return (
      <ActivityRow
        icon={activity.icon}
        running
        summary={
          <>
            {t`Preparing ${name}`} {path ? <FileName path={path} /> : null}
          </>
        }
      >
        {input ? <ToolInputPreview input={input} /> : null}
      </ActivityRow>
    );
  }

  if (name === "codemode") return <CodemodeRow tool={tool} calls={calls} callCount={callCount} />;

  if (name === "bash") {
    const text = command || t`No command details`;
    return (
      <ActivityRow
        {...activity}
        summary={
          <>
            {status === "failed" ? t`Command failed (${text})` : text}
            {status !== "failed" ? suffixNode : null}
          </>
        }
      >
        <ShellBlock command={command} output={output} className="mt-3" />
      </ActivityRow>
    );
  }

  if (name === "read") {
    return (
      <ActivityRow
        {...activity}
        summary={
          <>
            <Label>{running ? t`Reading` : t`Read`}</Label> {path ? <FileName path={path} /> : t`File`}
            {suffixNode}
          </>
        }
      >
        {preview}
      </ActivityRow>
    );
  }

  if (name === "edit" || name === "write") {
    const verb = name === "edit" ? (running ? t`Editing` : t`Edited`) : running ? t`Writing` : t`Wrote`;
    return (
      <ActivityRow
        {...activity}
        trailing={trailing}
        summary={
          <>
            <Label>{verb}</Label> {path ? <FileName path={path} /> : t`File`}
            {suffixNode}
          </>
        }
      >
        {patch && path ? (
          <DiffView fileName={toolFileName(path)} lines={parsePatch(patch)} className="mt-1.5" />
        ) : null}
        {running && input ? <ToolInputPreview input={input} /> : null}
        {preview}
      </ActivityRow>
    );
  }

  if (searchLabel) {
    return (
      <ActivityRow
        {...activity}
        summary={
          <>
            <Label>{running ? t`Searching` : searchLabel}</Label> {path ?? t`File`}
            {suffixNode}
          </>
        }
      />
    );
  }

  return (
    <ActivityRow
      {...activity}
      summary={
        <>
          <Label>{running ? t`Calling` : t`Called`}</Label> {name}
          {suffixNode}
        </>
      }
    >
      {output ? (
        <div className="mt-3 rounded-lg border border-subtle bg-surface-secondary p-2">
          <pre
            tabIndex={0}
            className="max-h-60 overflow-auto rounded-sm font-mono text-sm break-words whitespace-pre-wrap text-default focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {output}
          </pre>
          {tool.truncated ? <p className="mt-1 text-xs text-tertiary">{t`Output was truncated`}</p> : null}
        </div>
      ) : undefined}
    </ActivityRow>
  );
}
