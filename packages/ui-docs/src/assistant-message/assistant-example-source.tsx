import { CodeBlock } from "@pi-desktop/ui/components/code-block";

export function AssistantExampleSource({ code }: { code: string }) {
  return (
    <details className="mt-3 border-t border-default pt-3">
      <summary className="cursor-pointer text-sm font-medium text-secondary hover:text-default">查看示例代码</summary>
      <CodeBlock className="mt-3" language="TSX" code={code} />
    </details>
  );
}
