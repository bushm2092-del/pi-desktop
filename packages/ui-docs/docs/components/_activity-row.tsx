import { ActivityRow } from "@pi-desktop/ui/components/activity-row";
import { Example } from "@ui-docs/example";

export default function ActivityRowExample() {
  return (
    <Example>
      <ActivityRow summary="编辑了文件读取文件运行了命令">
        <p className="mt-2 text-sm text-tertiary">展开后的明细</p>
      </ActivityRow>
    </Example>
  );
}
