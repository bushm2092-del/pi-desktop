import { useState, type ReactNode } from "react";
import { useLingui } from "@lingui/react/macro";
import { Tabs, TabsList, TabsTrigger, TabsContent, TabsCount } from "@pi-desktop/ui/components/tabs";
import { Button } from "@pi-desktop/ui/components/button";
import { Spinner } from "@pi-desktop/ui/components/spinner";
import { Alert } from "@pi-desktop/ui/components/alert";
import { errorMessage } from "@/i18n/error-message";
import { SettingRow, SettingRows } from "../settings-controls";
import { Catalog } from "./catalog";
import { ConfirmChange, InstalledActions } from "./package-actions";
import { PackageDetail } from "./package-detail";
import { usePackages } from "./use-packages";

export function Marketplace({ builtins }: { builtins: ReactNode }) {
  const { t } = useLingui();
  const m = usePackages();
  const [detail, open] = useState<string>();
  const [updates, setUpdates] = useState(false);
  const data = m.installed.data;
  const rows = data?.items.filter((i) => !updates || i.update);
  return (
    <Tabs defaultValue="discover" className="flex min-w-0 flex-col gap-3">
      <TabsList aria-label={t`Plugins`}>
        <TabsTrigger value="discover">{t`Discover`}</TabsTrigger>
        <TabsTrigger value="installed">
          {t`Installed`}
          {data && <TabsCount>{data.items.length}</TabsCount>}
        </TabsTrigger>
        <TabsTrigger value="builtins">{t`Built-in capabilities`}</TabsTrigger>
      </TabsList>
      {m.installed.error && (
        <Alert
          variant="danger"
          action={<Button size="sm" onClick={() => void m.installed.refetch()}>{t`Retry`}</Button>}
        >
          {errorMessage(m.installed.error)}
        </Alert>
      )}
      {m.projectId && data && !data.trusted && (
        <Alert variant="warning">{t`This project is untrusted. Only global packages are available.`}</Alert>
      )}
      {m.progress && (
        <div role="status" className="flex items-center gap-2 text-sm">
          <Spinner />
          {t`Working…`} {m.progress}
        </div>
      )}
      <TabsContent value="discover">
        <Catalog m={m} open={open} />
      </TabsContent>
      <TabsContent value="installed" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={m.installed.isFetching || !!m.progress}
            onClick={m.check}
          >{t`Check for updates`}</Button>
          {m.checking && data && (
            <Button variant={updates ? "solid" : "ghost"} size="sm" onClick={() => setUpdates(!updates)}>
              {t`Updates`} · {data.items.filter((i) => i.update).length}
            </Button>
          )}
          {m.installed.isFetching && <Spinner />}
        </div>
        <p className="text-sm text-secondary">{t`npm packages shared with Pi TUI`}</p>
        {rows?.length === 0 ? (
          <p className="text-secondary">{updates ? t`No updates found` : t`No npm packages installed`}</p>
        ) : (
          rows && (
            <SettingRows>
              {rows.map((item) => (
                <SettingRow
                  key={item.scope + item.name}
                  title={item.name}
                  description={
                    <>
                      <Button variant="transparent" size="xs" onClick={() => open(item.name)}>{t`Details`}</Button> ·{" "}
                      {item.scope === "project" ? m.project?.name : t`Global`} · {item.version ?? t`Missing`}{" "}
                      {item.pinned ? t`Pinned` : ""}
                    </>
                  }
                >
                  <InstalledActions m={m} item={item} />
                </SettingRow>
              ))}
            </SettingRows>
          )
        )}
      </TabsContent>
      <TabsContent value="builtins">{builtins}</TabsContent>
      {detail && <PackageDetail name={detail} m={m} close={() => open(undefined)} />}
      {m.pending && <ConfirmChange m={m} request={m.pending} />}
    </Tabs>
  );
}
