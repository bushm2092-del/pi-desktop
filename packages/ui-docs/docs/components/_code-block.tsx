import { CodeBlock } from "@pi-desktop/ui/components/code-block";
import { Example } from "@ui-docs/example";

const code = `export function sum(a: number, b: number) {
  return a + b;
}`;

export default function CodeBlockExample() {
  return (
    <Example>
      <div className="w-full max-w-xl">
        <CodeBlock language="ts" code={code} />
      </div>
    </Example>
  );
}
