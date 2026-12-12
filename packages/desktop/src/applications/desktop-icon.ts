import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { extname, isAbsolute, join } from "node:path";

const allowedExtensions = new Set([".png", ".svg"]);
const iconSizes = ["32x32", "48x48", "scalable", "64x64", "24x24", "16x16", "128x128", "256x256"];

function desktopEntryIcon(text: string) {
  let entry = false;
  for (const line of text.split(/\r?\n/u)) {
    const field = line.trim();
    if (field.startsWith("[")) entry = field === "[Desktop Entry]";
    if (entry && field.startsWith("Icon=")) return field.slice(5).trim();
  }
}

async function isIcon(path: string) {
  if (!allowedExtensions.has(extname(path).toLowerCase())) return false;
  const file = await stat(path).catch(() => undefined);
  return !!file?.isFile() && file.size <= 512 * 1024;
}

/** Follow an installed XDG desktop entry's Icon key into the hicolor theme or pixmaps. */
export async function findDesktopIcon(
  desktopIds: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
  home = homedir(),
) {
  const data = [
    env.XDG_DATA_HOME || join(home, ".local", "share"),
    ...(env.XDG_DATA_DIRS || "/usr/local/share:/usr/share").split(":"),
    join(home, ".local", "share", "flatpak", "exports", "share"),
    "/var/lib/flatpak/exports/share",
    "/var/lib/snapd/desktop",
  ].filter(isAbsolute);
  const iconRoots = [join(home, ".icons"), ...data.map((directory) => join(directory, "icons"))];
  for (const id of desktopIds.filter((id) => /^[a-z0-9._-]+$/iu.test(id))) {
    const file = id.endsWith(".desktop") ? id : `${id}.desktop`;
    for (const directory of data) {
      const entry = await readFile(join(directory, "applications", file), "utf8").catch(() => undefined);
      const icon = entry && desktopEntryIcon(entry);
      if (!icon) continue;
      if (isAbsolute(icon)) {
        if (await isIcon(icon)) return icon;
        break;
      }
      if (!/^[a-z0-9._-]+$/iu.test(icon)) break;
      const files = allowedExtensions.has(extname(icon)) ? [icon] : [`${icon}.png`, `${icon}.svg`];
      const directories = [
        ...iconSizes.flatMap((size) => iconRoots.map((root) => join(root, "hicolor", size, "apps"))),
        ...data.map((root) => join(root, "pixmaps")),
      ];
      for (const parent of directories) {
        for (const name of files) {
          const candidate = join(parent, name);
          if (await isIcon(candidate)) return candidate;
        }
      }
      break;
    }
  }
}
