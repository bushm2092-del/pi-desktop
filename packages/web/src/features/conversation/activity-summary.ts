import { msg, plural } from "@lingui/core/macro";
import type { I18n, MessageDescriptor } from "@lingui/core";
import type { ToolActivity } from "@pi-desktop/protocol";

const searching = msg`Searching`;
const toolLabels = new Map<string, { running: MessageDescriptor; done: MessageDescriptor }>([
  ["bash", { running: msg`Running a command`, done: msg`Ran a command` }],
  ["codemode", { running: msg`Running a script`, done: msg`Ran a script` }],
  ["read", { running: msg`Reading`, done: msg`Read` }],
  ["write", { running: msg`Writing`, done: msg`Wrote` }],
  ["edit", { running: msg`Editing`, done: msg`Edited` }],
  ["grep", { running: searching, done: msg`Searched` }],
  ["find", { running: searching, done: msg`Found` }],
  ["ls", { running: searching, done: msg`Listed` }],
]);

export const toolFileName = (path: string) => path.slice(path.lastIndexOf("/") + 1) || path;

export function toolActivitySummary({ name, command, path, status }: ToolActivity, i18n: I18n) {
  if (status === "preparing") {
    return [i18n._(msg`Preparing ${name}`), path && toolFileName(path)].filter(Boolean).join(" · ");
  }
  const labels = toolLabels.get(name);
  const running = status === "running";
  const label = labels
    ? i18n._(running ? labels.running : labels.done)
    : i18n._(running ? msg`Calling ${name}` : msg`Called ${name}`);
  const detail = labels && (name === "bash" ? command : path && toolFileName(path));
  const outcome =
    status === "failed"
      ? i18n._(msg`Failed`)
      : status === "interrupted"
        ? i18n._(msg`Interrupted`)
        : undefined;
  return [label, detail, outcome].filter(Boolean).join(" · ");
}

export function completedActivitySummary(toolCount: number, reasoningCount: number, i18n: I18n) {
  const calls = i18n._(msg`${plural(toolCount, { one: "# tool call", other: "# tool calls" })}`);
  if (!reasoningCount) return calls;
  const reasoning = i18n._(
    msg`${plural(reasoningCount, { one: "# reasoning step", other: "# reasoning steps" })}`,
  );
  return `${calls} · ${reasoning}`;
}
