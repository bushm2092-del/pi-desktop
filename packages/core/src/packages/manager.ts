import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getAgentDir, DefaultPackageManager, SettingsManager } from "@earendil-works/pi-coding-agent";
import { npmName, type InstalledPackage, type MethodParams } from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import { sessionSettings } from "../sessions/pi-sessions.js";
import { catalog, packageDetail, downloads } from "./catalog.js";

type Change = MethodParams<"packages.change">;
type Context = { cwd: string; projectTrusted: boolean };
function parse(source: string) {
  if (!source.startsWith("npm:")) return;
  const spec = source.slice(4);
  const at = spec.indexOf("@", 1);
  const name = npmName.safeParse(at < 0 ? spec : spec.slice(0, at));
  if (name.success) return { name: name.data, pinned: at >= 0 };
}
function manager(cwd: string, settingsManager: SettingsManager) {
  return new DefaultPackageManager({ cwd, agentDir: getAgentDir(), settingsManager, commandOutput: "capture" });
}
// Pi's update(source) matches both scopes. Limit update discovery and execution to the selected npm entries.
function scoped(cwd: string, settings: SettingsManager, scope: Change["scope"]) {
  const local = scope === "project";
  return manager(
    cwd,
    SettingsManager.fromStorage(
      {
        withLock(key, read) {
          const config = key === "global" ? settings.getGlobalSettings() : settings.getProjectSettings();
          const packages =
            (key === "project") === local
              ? config.packages?.filter((pkg) => parse(typeof pkg === "string" ? pkg : pkg.source))
              : [];
          read(JSON.stringify({ ...config, packages }));
        },
      },
      { projectTrusted: local },
    ),
  );
}

export class PackageService {
  catalog = catalog;
  detail = packageDetail;
  downloads = downloads;
  private busy = false;

  async installed({ cwd, projectTrusted }: Context, check: boolean) {
    const settings = sessionSettings(cwd, projectTrusted);
    const trusted = projectTrusted && settings.isProjectTrusted();
    const items: InstalledPackage[] = [];
    for (const scope of trusted ? (["user", "project"] as const) : (["user"] as const)) {
      const pi = scoped(cwd, settings, scope);
      const updates = check ? await pi.checkForAvailableUpdates() : [];
      for (const pkg of pi.listConfiguredPackages()) {
        const parsed = parse(pkg.source);
        if (!parsed) continue;
        let version: string | null = null;
        if (pkg.installedPath) {
          try {
            const manifest = JSON.parse(await readFile(join(pkg.installedPath, "package.json"), "utf8"));
            if (typeof manifest.version === "string") version = manifest.version;
          } catch {
            /* Missing or broken packages can still be removed. */
          }
        }
        items.push({
          ...parsed,
          scope,
          version,
          update: updates.some((u) => u.source === pkg.source && u.scope === scope),
        });
      }
    }
    return { items, trusted };
  }

  async change(
    { cwd, projectTrusted }: Context,
    { name, action, scope }: Change,
    progress: (running: boolean) => void,
  ) {
    if (this.busy) throw new CoreError("Conflict", "Package manager busy", "packageBusy");
    this.busy = true;
    try {
      progress(true);
      const local = scope === "project";
      const settings = sessionSettings(cwd, local && projectTrusted);
      if (local && !settings.isProjectTrusted())
        throw new CoreError("Conflict", "Untrusted project", "projectResourceUntrusted");
      const pi = manager(cwd, settings);
      const target = scoped(cwd, settings, scope);
      const existing = target.listConfiguredPackages().find((p) => parse(p.source)?.name === name);
      if (action === "install") {
        if (existing) throw new Error("Already configured");
        await pi.installAndPersist("npm:" + name, { local });
      } else {
        if (!existing) throw new Error("Package missing");
        if (action === "remove") {
          if (!(await pi.removeAndPersist(existing.source, { local }))) throw new Error("Not removed");
        } else {
          if (parse(existing.source)?.pinned) throw new Error("Pinned version");
          await target.update(existing.source);
        }
      }
      await settings.flush();
      if (settings.drainErrors().length) throw new Error("Settings write failed");
      return {};
    } catch (error) {
      if (error instanceof CoreError) throw error;
      throw new CoreError("Conflict", "Package operation failed", "packageChangeFailed");
    } finally {
      this.busy = false;
      progress(false);
    }
  }
}
