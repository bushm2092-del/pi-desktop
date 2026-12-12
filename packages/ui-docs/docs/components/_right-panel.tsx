import { Launcher } from "@pi-desktop/web/preview/panel-launcher";
import { PanelFrame } from "@pi-desktop/web/preview/panel-frame";
import type { LauncherTab } from "@pi-desktop/web/preview/panel-store";
import { PanelControlButtons } from "@pi-desktop/web/preview/panel-controls";

const exampleTab: LauncherTab = { kind: "launcher", id: "gallery-new-tab", title: "" };

export default function RightPanelExamples() {
  return (
    <section id="right-panel" className="flex flex-col gap-3">
      <h2 className="text-base font-medium text-default">右侧面板</h2>
      {[
        { title: "新标签页 · 未选择项目", filesAvailable: false },
        { title: "新标签页 · 已选择项目", filesAvailable: true },
      ].map(({ title, filesAvailable }) => (
        <figure key={title} className="flex flex-col gap-2">
          <figcaption className="text-sm text-secondary">{title}</figcaption>
          <div className="w-full max-w-[577.5px] overflow-hidden rounded-xl border border-subtle">
            <PanelFrame
              inert
              className="h-100"
              tabs={[exampleTab]}
              activeTabId={exampleTab.id}
              controls={<PanelControlButtons open showMaximize />}
              renderTab={() => <Launcher filesAvailable={filesAvailable} />}
            />
          </div>
        </figure>
      ))}
    </section>
  );
}
