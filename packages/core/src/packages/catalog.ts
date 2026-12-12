import { npmName, packageKind, type MethodParams, type PackageItem, type PackageKind } from "@pi-desktop/protocol";
import { z } from "zod";
import { piCatalog } from "./pi-catalog.js";
import { source, packageData } from "./source.js";

const metadata = z.object({
  name: npmName,
  version: z.string(),
  description: z.string().nullish(),
  date: z.iso.datetime({ offset: true }).optional(),
  author: z.union([z.string(), z.object({ name: z.string().optional() })]).nullish(),
  publisher: z.object({ username: z.string().optional() }).nullish(),
  keywords: z.array(z.string()).nullish(),
  pi: z.record(z.string(), z.unknown()).nullish(),
});
function describe(pkg: z.infer<typeof metadata>) {
  const keys = pkg.keywords?.map((s) => s.toLowerCase()) ?? [];
  const kinds = packageKind.options.filter(
    (k: PackageKind) =>
      pkg.pi?.[k + "s"] != null || keys.some((word) => [k, k + "s", "pi-" + k, "pi-" + k + "s"].includes(word)),
  );
  return {
    name: pkg.name,
    version: pkg.version,
    description: pkg.description ?? "",
    kinds,
    date: pkg.date ?? "",
    author: (typeof pkg.author === "string" ? pkg.author : pkg.author?.name) ?? pkg.publisher?.username ?? "",
  };
}
const row = z.object({ package: metadata, downloads: z.object({ monthly: z.number().nonnegative() }).optional() });
async function search(query: string, page: number) {
  const count = 250;
  const term = query ? "%20" + encodeURIComponent(query) : "";
  const url =
    "https://registry.npmjs.org/-/v1/search?text=keywords:pi-package" +
    term +
    "&size=" +
    count +
    "&from=" +
    page * count;
  const { objects, total } = z
    .object({ objects: z.array(z.unknown()), total: z.number() })
    .parse(JSON.parse(await source(url)));
  const items: PackageItem[] = [];
  for (const raw of objects) {
    const result = row.safeParse(raw);
    if (!result.success || !result.data.package.keywords?.includes("pi-package")) continue;
    const { package: pkg, downloads } = result.data;
    items.push({ ...describe(pkg), monthly: downloads?.monthly ?? null, origin: "npm" });
  }
  return { items, more: objects.length === count && (page + 1) * count < total };
}

export function catalog({ query, page }: MethodParams<"packages.catalog">) {
  return packageData(async () => {
    const [registry, { items: official, recent }] = await Promise.all([
      search(query, page).catch(() => undefined),
      piCatalog(query, page).catch(() => ({ items: [], recent: [] })),
    ]);
    if (!registry && !official.length) throw new Error("No catalog");
    const rows = new Map(registry?.items.map((row) => [row.name, row]));
    for (const card of official) {
      const npm = rows.get(card.name);
      rows.set(card.name, {
        ...card,
        version: npm?.version ?? "",
        kinds: card.kinds.length ? card.kinds : (npm?.kinds ?? []),
      });
    }
    return {
      recent,
      items: [...rows.values()],
      more: registry?.more || official.length === 50,
      official: !!official.length,
      registry: !!registry,
    };
  });
}
const packument = z.object({
  "dist-tags": z.object({ latest: z.string() }),
  versions: z.record(z.string(), z.unknown()),
  time: z.record(z.string(), z.string()).optional(),
  readme: z.string().nullish(),
  repository: z.union([z.string(), z.object({ url: z.string().optional() })]).nullish(),
});
export function packageDetail(name: string) {
  return packageData(async () => {
    const doc = packument.parse(
      JSON.parse(await source("https://registry.npmjs.org/" + encodeURIComponent(name), 16_000_000)),
    );
    const latest = doc["dist-tags"].latest;
    const pkg = metadata.parse(doc.versions[latest]);
    if (pkg.name !== name) throw new Error("Package mismatch");
    const repo = (typeof doc.repository === "string" ? doc.repository : doc.repository?.url)
      ?.replace(/^git\+/, "")
      .replace(/\.git$/, "");
    return {
      ...describe(pkg),
      date: z.iso.datetime({ offset: true }).safeParse(doc.time?.[latest]).data ?? "",
      readme: doc.readme?.slice(0, 100000) ?? "",
      repository: repo && /^https:\/\/(github\.com|gitlab\.com|bitbucket\.org)\//i.test(repo) ? repo : undefined,
    };
  });
}
export function downloads(name: string) {
  return packageData(
    async () =>
      z
        .object({
          package: z.literal(name),
          downloads: z.array(z.object({ day: z.iso.date(), downloads: z.number().nonnegative() })).max(32),
        })
        .parse(JSON.parse(await source("https://api.npmjs.org/downloads/range/last-month/" + encodeURIComponent(name))))
        .downloads,
  );
}
