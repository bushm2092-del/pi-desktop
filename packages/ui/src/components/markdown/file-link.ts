export interface MarkdownFileLocation {
  line: number;
  column?: number;
}

export interface MarkdownFileTarget {
  path: string;
  location?: MarkdownFileLocation;
}

export function normalizeMarkdownFileHref(href: string) {
  if (/^[a-z]:\/(?!\/)/i.test(href)) return `file:///${href}`;
  if (/^[a-z\d_.%-]+\.[a-z\d_%-]+:\d+(?::\d+)?(?:[?#]|$)/i.test(href)) return `./${href}`;
  return href;
}

export function markdownFileTarget(href: string): MarkdownFileTarget | undefined {
  const [beforeHash = "", fragment] = normalizeMarkdownFileHref(href).split("#", 2);
  const destination = beforeHash.split("?", 1)[0]!;
  const fileUrl = /^file:/i.test(destination);
  if (!destination || (!fileUrl && /^(?:\/\/|[a-z][a-z\d+.-]*:)/i.test(destination))) return;

  const rawPath = fileUrl ? /^file:(?:\/\/(?:localhost)?)?(\/[^/].*)$/i.exec(destination)?.[1] : destination;
  if (!rawPath) return;
  const suffix = /:(\d+)(?::(\d+))?$/.exec(rawPath);
  const anchor = fragment && /^L(\d+)(?:C(\d+))?(?:-L\d+(?:C\d+)?)?$/i.exec(fragment);
  const position = anchor || suffix;
  const line = position ? Number(position[1]) : undefined;
  const column = position?.[2] ? Number(position[2]) : undefined;
  if (line !== undefined && (!Number.isSafeInteger(line) || line < 1)) return;
  if (column !== undefined && (!Number.isSafeInteger(column) || column < 1)) return;

  try {
    const path = decodeURIComponent(suffix ? rawPath.slice(0, suffix.index) : rawPath)
      .replace(/^\/([a-z]:\/)/i, "$1");
    const name = path.split(/[\\/]/).at(-1);
    if (!name || name === "." || name === ".." || /[\u0000-\u001f]/.test(path) || /^[\\/]{2}/.test(path)) return;
    if (!fileUrl && !path.includes("/") && !name.includes(".")) return;
    const resolvedPath = path.startsWith("./") && !path.slice(2).includes("/") && path.slice(2).includes(".")
      ? path.slice(2)
      : path;
    return { path: resolvedPath, ...(line === undefined ? {} : { location: { line, ...(column === undefined ? {} : { column }) } }) };
  } catch {
    return;
  }
}
