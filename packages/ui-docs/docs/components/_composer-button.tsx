import { ComposerButton } from "@pi-desktop/ui/components/composer-button";
import { MoreIcon, SearchIcon } from "@pi-desktop/ui/components/icons";
import { Example } from "@ui-docs/example";

export default function ComposerButtonExample() {
  return (
    <Example>
      <ComposerButton>完全访问</ComposerButton>
      <ComposerButton variant="icon" aria-label="编辑器图标按钮">
        <SearchIcon />
      </ComposerButton>
      <ComposerButton variant="icon-sm" aria-label="编辑器小图标按钮">
        <MoreIcon />
      </ComposerButton>
    </Example>
  );
}
