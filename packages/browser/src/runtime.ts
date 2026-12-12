export function parseWebAddress(value: string) {
  const url = URL.parse(value);
  return url && (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password
    ? url
    : null;
}
