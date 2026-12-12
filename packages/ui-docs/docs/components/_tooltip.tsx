import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { MoreIcon } from "@pi-desktop/ui/components/icons";
import { Tooltip } from "@pi-desktop/ui/components/tooltip";
import { Example } from "@ui-docs/example";

export default function TooltipExample() {
  return (
    <Example>
      <Tooltip content="归档聊天">
        <IconButton variant="transparent" size="xs" aria-label="归档聊天">
          <MoreIcon />
        </IconButton>
      </Tooltip>
    </Example>
  );
}
