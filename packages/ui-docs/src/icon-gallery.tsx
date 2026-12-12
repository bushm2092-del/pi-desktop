import { Fragment, useState, type ComponentType } from "react";
import { Button } from "@pi-desktop/ui/components/button";
import * as sharedIcons from "@pi-desktop/ui/components/icons";
import { PiLogo } from "@pi-desktop/ui/components/pi-logo";
import { ReasoningIcon } from "@pi-desktop/ui/components/reasoning-icons";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import * as appIcons from "@pi-desktop/web/preview/icons";
import { useIconClipboard } from "./use-icon-clipboard";
import styles from "./gallery.module.css";

type IconGroup = "shared" | "app";
type GalleryIcon = {
  name: string;
  group: IconGroup;
  source: string;
  Icon: ComponentType<{ className?: string }>;
};

const { PanelToggleIcon, ...standardAppIcons } = appIcons;

const icons: GalleryIcon[] = [
  ...Object.entries(sharedIcons).map(([name, Icon]) => ({
    name,
    Icon,
    group: "shared" as const,
    source: "@pi-desktop/ui/components/icons",
  })),
  { name: "PiLogo", Icon: PiLogo, group: "shared", source: "@pi-desktop/ui/components/pi-logo" },
  {
    name: "ReasoningIcon",
    Icon: ReasoningIcon,
    group: "shared",
    source: "@pi-desktop/ui/components/reasoning-icons",
  },
  ...Object.entries(standardAppIcons).map(([name, Icon]) => ({
    name,
    Icon,
    group: "app" as const,
    source: "@pi-desktop/web/preview/icons",
  })),
  {
    name: "PanelToggleIcon",
    Icon: ({ className }) => <PanelToggleIcon className={className} open />,
    group: "app",
    source: "@pi-desktop/web/preview/icons",
  },
];
icons.sort((left, right) => left.name.localeCompare(right.name));

const filters = [
  { value: "all", label: "全部" },
  { value: "shared", label: "共享图标" },
  { value: "app", label: "应用图标" },
] as const;

const searchAliases: Partial<Record<string, string>> = {
  AddProjectIcon: "新建 添加 项目",
  ArchiveIcon: "归档",
  BackIcon: "后退 返回",
  CheckIcon: "勾选 完成",
  ChevronRightIcon: "箭头 展开",
  CloseIcon: "关闭 删除 取消",
  ComputerIcon: "电脑 设备",
  ConversationQuoteIcon: "会话引用",
  CopyIcon: "复制",
  CopiedIcon: "复制 完成",
  ExpandIcon: "展开 最大化",
  ExternalLinkIcon: "跳转 外链",
  FolderExpandedIcon: "展开 文件夹",
  FolderIcon: "目录 文件夹",
  FolderOpenIcon: "打开 文件夹",
  ForwardIcon: "前进",
  HomeIcon: "主页 首页",
  ImageIcon: "图片",
  MoreIcon: "更多 菜单",
  NewChatIcon: "新聊天 创建对话",
  PanelToggleIcon: "面板 侧栏",
  PencilIcon: "编辑",
  PinIcon: "置顶",
  PlusIcon: "增加 添加 新建",
  PlusCompactIcon: "增加 添加 新建",
  ReasoningIcon: "思考 推理",
  SearchCompactIcon: "搜索 查找",
  SearchIcon: "搜索 查找",
  SessionHierarchyIcon: "会话树 层级 浏览 tree",
  SessionForkIcon: "会话分支 创建 fork",
  SessionTreeIcon: "会话树 分支 历史",
  ShareIcon: "分享 导出 会话",
  SkillIcon: "技能",
  SpeakerIcon: "扬声器 朗读",
};

function iconWords(name: string) {
  return name.split(/(?<=[a-z0-9])(?=[A-Z])/);
}

function matchesSearch(name: string, query: string) {
  const searchable = `${name} ${iconWords(name).join(" ")} ${searchAliases[name] ?? ""}`;
  return searchable.toLowerCase().includes(query);
}

export function IconGallery() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]["value"]>("all");
  const { copySnippet, copiedName, message } = useIconClipboard();
  const term = query.trim().toLowerCase();
  const visibleIcons = icons.filter(
    ({ group, name }) => (filter === "all" || group === filter) && matchesSearch(name, term),
  );

  return (
    <div className="rp-not-doc">
      <div className={styles.iconControls}>
        <SearchInput
          label="搜索图标"
          placeholder="搜索图标，例如 Search 或 文件夹"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className={styles.iconFilters} role="group" aria-label="图标来源">
          {filters.map(({ value, label }) => (
            <Button
              key={value}
              size="xs"
              aria-pressed={filter === value}
              selected={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      <div className={styles.iconSummary}>
        <span>{visibleIcons.length} 个图标</span>
        <span role="status">{message}</span>
      </div>
      {visibleIcons.length ? (
        <div className={styles.iconGrid}>
          {visibleIcons.map(({ name, source, Icon }) => (
            <Button key={name} asChild variant="transparent" className={styles.iconCard}>
              <button
                type="button"
                aria-label={`复制 ${name} 的导入语句`}
                onClick={() => void copySnippet(`import { ${name} } from "${source}";`, name)}
                title={`import { ${name} } from "${source}";`}
              >
                <span aria-hidden="true">
                  <Icon className={styles.iconArt} />
                </span>
                <span className={styles.iconName}>
                  {copiedName === name
                    ? "已复制"
                    : iconWords(name).map((word, index) => (
                        <Fragment key={`${word}-${index}`}>
                          {index > 0 && <wbr />}
                          {word}
                        </Fragment>
                      ))}
                </span>
              </button>
            </Button>
          ))}
        </div>
      ) : (
        <div className={styles.emptyState}>
          <p>没有找到匹配的图标。</p>
          <Button
            size="xs"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
          >
            清除筛选
          </Button>
        </div>
      )}
    </div>
  );
}
