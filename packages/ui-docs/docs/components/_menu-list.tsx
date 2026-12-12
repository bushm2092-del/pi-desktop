import { MenuList, MenuOption } from "@pi-desktop/ui/components/menu-list";
import { CopyIcon, PencilIcon } from "@pi-desktop/ui/components/icons";
import { Example } from "@ui-docs/example";

export default function MenuListExample() {
  return (
    <Example>
      <MenuList label="命令" listId="docs-menu-list" status="已显示全部" className="w-72">
        <MenuOption id="docs-menu-list-1" icon={<PencilIcon />} description="创建新的聊天" active>
          /new
        </MenuOption>
        <MenuOption id="docs-menu-list-2" icon={<CopyIcon />} shortcut="⌘K">
          /compact
        </MenuOption>
      </MenuList>
    </Example>
  );
}
