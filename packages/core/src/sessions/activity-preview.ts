export function activityPreview(text: string | undefined) {
  return (
    text
      ?.trim()
      .slice(0, 4096)
      .replace(/\s+/g, " ")
      .slice(0, 280)
      .replace(/[\uD800-\uDBFF]$/, "") || undefined
  );
}
