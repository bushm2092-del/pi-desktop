import { FolderIcon } from "@pi-desktop/web/preview/icons";
import { ListField, ListFieldAction, ListFieldItem } from "@pi-desktop/ui/components/list-field";
import { Example } from "@ui-docs/example";

export default function ListFieldExample() {
  return (
    <Example>
      <ListField radius="xl" className="w-full max-w-md">
        <ListFieldItem icon={<FolderIcon />} onRemove={() => {}}>
          pi-desktop
        </ListFieldItem>
        <ListFieldItem icon={<FolderIcon />} onRemove={() => {}}>
          pi-desktop-ui-styles
        </ListFieldItem>
        <ListFieldAction icon={<FolderIcon />}>添加文件夹</ListFieldAction>
      </ListField>
    </Example>
  );
}
