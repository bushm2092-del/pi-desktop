import { Button } from "@pi-desktop/ui/components/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle, DialogTrigger } from "@pi-desktop/ui/components/dialog";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import settingsStyles from "@pi-desktop/web/preview/settings-dialog.module.css";
import { Example } from "@ui-docs/example";

export default function DialogExample() {
  return (
    <Example>
      <Dialog>
        <DialogTrigger asChild>
          <Button>打开设置弹窗</Button>
        </DialogTrigger>
        <DialogContent className={settingsStyles.dialog} aria-describedby={undefined}>
          <DialogTitle className="sr-only">设置</DialogTitle>
          <DialogCloseButton />
          <div className={settingsStyles.layout}>
            <nav className={settingsStyles.sidebar} aria-label="设置">
              <div className={settingsStyles.sidebarHeader}>
                <h2 className="ps-2 text-base font-semibold text-emphasis">设置</h2>
                <SearchInput className={settingsStyles.search} label="搜索设置" placeholder="搜索" />
              </div>
            </nav>
            <div className="flex-1 p-8">
              <h2 className="heading-dialog">账户</h2>
              <p className="text-secondary">Review your account details</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Example>
  );
}
