import { CommandMenu } from "@pi-desktop/ui/components/command-menu";
import { PencilIcon, SearchIcon } from "@pi-desktop/ui/components/icons";
import { Example } from "@ui-docs/example";
import { useState } from "react";

const tabs = [
  { id: "all", label: "全部" },
  { id: "chat", label: "聊天" },
];

export default function CommandMenuExample() {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const items = [
    { id: "new", label: "新聊天", icon: <PencilIcon />, shortcut: "⌘N", onSelect: () => {} },
    { id: "settings", label: "设置", icon: <SearchIcon />, shortcut: "⌘,", onSelect: () => {} },
  ].filter((item) => item.label.includes(query));
  return (
    <Example>
      <div className="w-full max-w-lg rounded-2xl border border-default bg-surface px-4">
        <CommandMenu
          label="命令面板"
          placeholder="搜索命令"
          query={query}
          onQueryChange={setQuery}
          groups={[{ id: "actions", heading: "操作", items }]}
          emptyText="没有匹配的命令"
          tabs={tabs}
          tab={tab}
          onTabChange={setTab}
        />
      </div>
    </Example>
  );
}
