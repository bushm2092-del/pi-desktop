import { Spinner } from "@pi-desktop/ui/components/spinner";
import { Example } from "@ui-docs/example";

export default function SpinnerExample() {
  return (
    <Example>
      <Spinner label="加载中" />
      <Spinner size="sm" label="正在生成" />
    </Example>
  );
}
