import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { MoreIcon, SearchCompactIcon, SearchIcon } from "@pi-desktop/ui/components/icons";
import { Example } from "@ui-docs/example";

export default function IconButtonExample() {
  return (
    <Example>
      <IconButton variant="transparent" size="xs" aria-label="更多">
        <MoreIcon />
      </IconButton>
      <IconButton size="sm" iconSize="sm" aria-label="搜索">
        <SearchCompactIcon />
      </IconButton>
      <IconButton size="lg" iconSize="lg" aria-label="导航搜索">
        <SearchIcon />
      </IconButton>
    </Example>
  );
}
