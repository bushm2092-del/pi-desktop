import { InfoCircleIcon } from "@pi-desktop/ui/components/icons";
import { InlineNotice } from "@pi-desktop/ui/components/inline-notice";
import { Example } from "@ui-docs/example";

export default function InlineNoticeExample() {
  return (
    <Example>
      <InlineNotice icon={<InfoCircleIcon />}>上下文已自动压缩</InlineNotice>
    </Example>
  );
}
