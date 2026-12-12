import { WebsitePreviewCard } from "@pi-desktop/ui/components/website-preview-card";
import { Example } from "@ui-docs/example";

export default function WebsitePreviewCardExample() {
  const url = "https://www.baidu.com/";
  const openTab = () => { window.open(url, "_blank", "noopener,noreferrer"); };
  return (
    <Example>
      <div className="w-full">
        <WebsitePreviewCard title="百度首页" subtitle="www.baidu.com" onOpen={openTab} destinations={[
          { id: "new", label: "在新标签页打开", onSelect: openTab },
          { id: "current", label: "在当前标签页打开", onSelect: () => window.location.assign(url) },
        ]} />
      </div>
    </Example>
  );
}
