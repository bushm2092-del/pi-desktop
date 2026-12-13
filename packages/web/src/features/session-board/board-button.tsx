import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { Columns3 } from "lucide-react";
import { useWorkspaceStore } from "../workspace/store";

export function BoardIcon() {
  return <Columns3 size={16} strokeWidth={1.5} aria-hidden="true" />;
}

export function BoardButton() {
  const { t } = useLingui();
  const active = useWorkspaceStore((state) => state.boardOpen && !state.browserWorkspace);
  const open = useWorkspaceStore((state) => state.openBoard);
  return (
    <Button
      size="md"
      iconSize="sm"
      className="gap-2 px-row-x text-base text-default [&>span]:justify-start"
      data-sidebar-destination="builtin:tasks"
      selected={active}
      aria-current={active ? "page" : undefined}
      onClick={open}
    >
      <BoardIcon />
      {t`Tasks`}
    </Button>
  );
}
