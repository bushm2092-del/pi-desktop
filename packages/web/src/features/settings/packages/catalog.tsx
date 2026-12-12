import { useState } from "react";
import { useLingui } from "@lingui/react/macro";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import { Select } from "@pi-desktop/ui/components/select";
import { Button } from "@pi-desktop/ui/components/button";
import { Spinner } from "@pi-desktop/ui/components/spinner";
import { Alert } from "@pi-desktop/ui/components/alert";
import { errorMessage } from "@/i18n/error-message";
import { useKindLabels } from "./kinds";
import { useCatalog, type Management } from "./use-packages";
import { InstallButton } from "./package-actions";

export function Catalog({ m, open }: { m: Management; open: (name: string) => void }) {
  const { t, i18n } = useLingui();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [sort, setSort] = useState("downloads");
  const [visible, setVisible] = useState(20);
  const { items, result, waiting } = useCatalog(query);
  const kinds = useKindLabels();
  const recent = result.data?.pages[0]?.recent ?? [];
  const q = query.trim().toLowerCase();
  const matches = items.filter(
    (i) =>
      (kind === "all" || i.kinds.some((k) => k === kind)) &&
      (!q || [i.name, i.author, i.description].some((s) => s.toLowerCase().includes(q))),
  );
  matches.sort(
    (a, b) =>
      Number(b.name === q) - Number(a.name === q) ||
      (sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "recent"
          ? b.date.localeCompare(a.date)
          : (b.monthly ?? -1) - (a.monthly ?? -1)),
  );
  const search = t`Search packages, authors or descriptions`;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <SearchInput
        label={search}
        placeholder={search}
        value={query}
        maxLength={100}
        onChange={(e) => {
          setQuery(e.target.value);
          setVisible(20);
        }}
      />
      <div className="grid grid-cols-2 gap-2">
        <Select
          size="sm"
          aria-label={t`Package type`}
          value={kind}
          options={[
            { value: "all", label: t`All types` },
            ...Object.entries(kinds).map(([value, label]) => ({ value, label })),
          ]}
          onValueChange={(v) => {
            setKind(v);
            setVisible(20);
          }}
        />
        <Select
          size="sm"
          aria-label={t`Sort packages`}
          value={sort}
          options={[
            { value: "downloads", label: t`Most downloads` },
            { value: "recent", label: t`Recently published` },
            { value: "name", label: t`Name` },
          ]}
          onValueChange={(v) => {
            setSort(v);
            setVisible(20);
          }}
        />
      </div>
      {result.error && (
        <Alert variant="danger" action={<Button size="sm" onClick={() => void result.refetch()}>{t`Retry`}</Button>}>
          {errorMessage(result.error)}
        </Alert>
      )}
      {waiting || result.isPending ? (
        <div role="status" className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : (
        result.data && (
          <>
            {!q && kind === "all" && sort === "downloads" && recent.length > 0 && (
              <section className="flex flex-col gap-2">
                <h3 className="text-base font-semibold">{t`Recently published`} · Pi</h3>
                <div className="grid grid-cols-2 gap-2">
                  {recent.slice(0, 2).map((r) => (
                    <button
                      type="button"
                      key={r.name}
                      onClick={() => open(r.name)}
                      className="min-w-0 cursor-pointer rounded-xl bg-surface-secondary p-3 text-start hover:bg-secondary-ghost-hover focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="block truncate text-sm font-medium">{r.name}</span>
                      <span className="line-clamp-2 break-words text-xs text-secondary">{r.description}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            <p className="text-xs text-secondary">
              {result.data.pages.every((p) => !p.registry)
                ? t`Pi catalog · npm data unavailable`
                : result.data.pages.some((p) => p.official)
                  ? t`Pi catalog and npm · monthly downloads by source`
                  : t`npm results · Pi catalog data unavailable`}{" "}
              · {t`${matches.length} matches loaded`}
            </p>
            {!matches.length && (
              <p className="py-4 text-center text-sm text-secondary">{t`No matching packages in the loaded results`}</p>
            )}
            <div className="grid min-w-0 gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
              {matches.slice(0, visible).map((row) => (
                <article key={row.name} className="flex min-w-0 flex-col gap-2 rounded-xl border border-default p-3">
                  <button
                    type="button"
                    className="flex flex-1 cursor-pointer flex-col gap-1 text-start focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => open(row.name)}
                  >
                    <span className="break-all text-base font-semibold hover:underline">{row.name}</span>
                    <span className="line-clamp-1 break-all text-xs text-secondary">
                      {[row.author, row.date && i18n.date(new Date(row.date))].filter(Boolean).join(" · ")}
                    </span>
                    <span className="line-clamp-2 break-words text-sm text-secondary">{row.description}</span>
                    {row.kinds.length > 0 && (
                      <span className="mt-1 text-xs text-secondary">{row.kinds.map((k) => kinds[k]).join(" · ")}</span>
                    )}
                  </button>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs text-secondary">
                      {row.monthly !== null && (
                        <>
                          {row.origin === "pi" ? "Pi" : "npm"} · ↓ {i18n.number(row.monthly, { notation: "compact" })}
                        </>
                      )}
                    </span>
                    <InstallButton m={m} name={row.name} />
                  </div>
                </article>
              ))}
            </div>
            {(matches.length > visible || result.hasNextPage) && (
              <Button
                variant="outline"
                disabled={result.isFetching}
                onClick={() => {
                  if (visible >= matches.length) void result.fetchNextPage();
                  setVisible((v) => v + 20);
                }}
              >
                {result.isFetching ? <Spinner /> : t`Load more`}
              </Button>
            )}
          </>
        )
      )}
    </div>
  );
}
