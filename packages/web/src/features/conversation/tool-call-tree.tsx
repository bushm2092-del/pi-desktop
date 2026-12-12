import type { ToolActivity } from "@pi-desktop/protocol";
import { ToolRow } from "./tool-row";

export function ToolCallTree({
  tools,
  onPreview,
}: {
  tools: readonly ToolActivity[];
  onPreview?: (path: string, patch?: string) => void;
}) {
  const ids = new Set(tools.map(({ id }) => id));
  const children = new Map<string | undefined, ToolActivity[]>();
  for (const tool of tools) {
    const parent =
      tool.parentToolCallId && ids.has(tool.parentToolCallId) ? tool.parentToolCallId : undefined;
    const siblings = children.get(parent);
    if (siblings) siblings.push(tool);
    else children.set(parent, [tool]);
  }

  function renderCalls(parent?: string) {
    return children.get(parent)?.map((tool) => (
      <div key={tool.id} className="min-w-0">
        <ToolRow
          tool={tool}
          onPreview={onPreview}
          calls={children.has(tool.id) ? renderCalls(tool.id) : undefined}
          callCount={children.get(tool.id)?.length ?? 0}
        />
      </div>
    ));
  }

  return renderCalls();
}
