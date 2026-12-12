import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Select } from "@pi-desktop/ui/components/select";
import { Dialog, DialogContent, DialogBody, DialogHeader, DialogFooter } from "@pi-desktop/ui/components/dialog";
import { errorMessage } from "@/i18n/error-message";
import type { InstalledPackage } from "@pi-desktop/protocol";
import type { Management, Change } from "./use-packages";

export function InstallButton({ name, m }: { name: string; m: Management }) {
  const { t } = useLingui();
  const entries = m.installed.data?.items.filter((i) => i.name === name);
  const global = entries?.some((i) => i.scope === "user");
  const local = entries?.some((i) => i.scope === "project");
  const canLocal = !!m.project && m.installed.data?.trusted;
  const installed = global && (!canLocal || local);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!entries || !!m.progress || installed}
      onClick={() => m.ask(name, "install", global ? "project" : "user")}
    >
      {installed ? t`Installed` : global ? t`Add to project` : local ? t`Install globally` : t`Install`}
    </Button>
  );
}

export function InstalledActions({ item, m }: { item: InstalledPackage; m: Management }) {
  const { t } = useLingui();
  return (
    <>
      {!item.pinned && item.version && (!m.checking || item.update) && (
        <Button
          variant="outline"
          size="sm"
          disabled={!!m.progress}
          onClick={() => m.ask(item.name, "update", item.scope)}
        >{t`Update`}</Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        color="danger"
        disabled={!!m.progress}
        onClick={() => m.ask(item.name, "remove", item.scope)}
      >{t`Uninstall`}</Button>
    </>
  );
}

export function ConfirmChange({ m, request }: { m: Management; request: Change }) {
  const { t } = useLingui();
  const { name, scope, action } = request;
  const label = { install: t`Install`, remove: t`Uninstall`, update: t`Update` }[action];
  const local = scope === "project";
  const options = [
    { value: "user", label: t`Global` },
    ...(m.project && m.installed.data?.trusted ? [{ value: "project", label: m.project.name }] : []),
  ];
  const invalid = local && (!m.project || m.projectId !== request.projectId || !m.installed.data?.trusted);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) m.dismiss();
      }}
    >
      <DialogContent className="w-[min(440px,94dvw)]">
        <DialogBody>
          <DialogHeader title={label + " · " + name} description={"npm:" + name} className="break-all" />
          {action === "install" && options.length > 1 ? (
            <Select
              aria-label={t`Install location`}
              options={options.map((o) => ({
                ...o,
                disabled: m.installed.data?.items.some((i) => i.name === name && i.scope === o.value),
              }))}
              value={scope}
              disabled={m.change.isPending}
              onValueChange={(v) => m.ask(name, action, v as Change["scope"])}
            />
          ) : null}
          <p className="text-sm text-secondary">
            {local
              ? t`This changes Pi packages for project ${m.project?.name} and affects Pi TUI in this project.`
              : t`This changes global Pi packages for both Pi Desktop and Pi TUI on the server.`}
          </p>
          {action !== "remove" && (
            <Alert variant="warning">{t`Packages can run code on the server and access your files. Only install packages you trust.`}</Alert>
          )}
          {m.change.error && <Alert variant="danger">{errorMessage(m.change.error)}</Alert>}
          <DialogFooter>
            <Button variant="ghost" disabled={m.change.isPending} onClick={m.dismiss}>{t`Cancel`}</Button>
            <Button
              color={action === "remove" ? "danger" : "primary"}
              disabled={invalid || !!m.progress}
              onClick={() => m.change.mutate(request)}
            >
              {m.change.isPending ? t`Working…` : label}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
