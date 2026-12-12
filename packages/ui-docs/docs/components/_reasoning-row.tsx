import { ReasoningRow } from "@pi-desktop/ui/components/reasoning-row";
import { Example } from "@ui-docs/example";

export default function ReasoningRowExample() {
  return (
    <Example>
      <div className="flex w-full max-w-xl flex-col gap-3">
        <ReasoningRow label="已思考" text={"**检查依赖关系**\n\n先确认 core 不依赖 Electron。"} />
        <ReasoningRow label="已思考" waitingLabel="正在思考" running />
      </div>
    </Example>
  );
}
