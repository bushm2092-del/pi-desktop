import { Button } from "@pi-desktop/ui/components/button";
import { ComposerButton } from "@pi-desktop/ui/components/composer-button";
import { CopyIcon, ExternalLinkIcon, MoreIcon, PencilIcon, SearchCompactIcon, SearchIcon} from "@pi-desktop/ui/components/icons";
import { iconClass } from "@pi-desktop/ui/lib/icon-class";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuSub, MenuSubContent, MenuSubTrigger, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { MenuList, MenuOption } from "@pi-desktop/ui/components/menu-list";
import { Example } from "@ui-docs/example";
import { cn } from "@pi-desktop/ui/lib/utils";

export default function MenuExample() {
  return (
    <Example>
      <Menu>
        <MenuTrigger asChild>
          <Button>账户菜单</Button>
        </MenuTrigger>
        <MenuContent align="start">
          <MenuLabel>hh · Pro</MenuLabel>
          <MenuSeparator />
          <MenuItem icon={<PencilIcon />} shortcut="⌥Space">
            显示智能伙伴
          </MenuItem>
          <MenuItem icon={<SearchCompactIcon />} shortcut="⌘,">
            设置
          </MenuItem>
          <MenuSeparator />
          <MenuSub>
            <MenuSubTrigger icon={<MoreIcon />}>帮助</MenuSubTrigger>
            <MenuSubContent>
              <MenuItem icon={<PencilIcon />}>新功能</MenuItem>
              <MenuSeparator />
              <MenuItem
                icon={<CopyIcon />}
                trailing={<ExternalLinkIcon className={cn(iconClass, "opacity-50")} />}
              >
                用户指南
              </MenuItem>
            </MenuSubContent>
          </MenuSub>
        </MenuContent>
      </Menu>
      <Menu>
        <MenuTrigger asChild>
          <ComposerButton variant="icon" aria-label="添加文件等内容">
            <SearchIcon />
          </ComposerButton>
        </MenuTrigger>
        <MenuContent align="start" side="top">
          <MenuLabel>添加</MenuLabel>
          <MenuItem icon={<CopyIcon />}>文件和文件夹</MenuItem>
          <MenuItem icon={<PencilIcon />} description="为新聊天选择项目">
            在项目中使用 Work
          </MenuItem>
          <MenuItem disabled icon={<MoreIcon />}>
            禁用项
          </MenuItem>
        </MenuContent>
      </Menu>
      <Menu>
        <MenuTrigger asChild>
          <Button>紧凑菜单</Button>
        </MenuTrigger>
        <MenuContent align="start" size="sm" className="w-80">
          <MenuLabel>添加</MenuLabel>
          <MenuItem icon={<CopyIcon />}>文件和文件夹</MenuItem>
          <MenuItem active icon={<PencilIcon />} description="设置要持续追求的目标">
            目标
          </MenuItem>
          <MenuItem icon={<MoreIcon />} description="这是一段很长很长很长很长很长的说明文字，空间不足时先被截断">
            标题保持完整
          </MenuItem>
        </MenuContent>
      </Menu>
      <MenuList label="建议列表" listId="docs-menu-list" className="w-80">
        <MenuOption icon={<CopyIcon />} description="读取并总结当前文件">
          /summarize
        </MenuOption>
        <MenuOption active icon={<PencilIcon />} description="按计划逐步执行">
          /plan
        </MenuOption>
      </MenuList>
    </Example>
  );
}
