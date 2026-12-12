import { createHash } from "node:crypto";

export const PROMPT_SOURCE_ENTRY = "pi-desktop:prompt-source";

function digest(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

export function promptSource(source: string, persistedText: string) {
  return { source, digest: digest(persistedText) };
}

export function readPromptSource(metadata: unknown, persistedText: string) {
  if (
    metadata &&
    typeof metadata === "object" &&
    "source" in metadata &&
    typeof metadata.source === "string" &&
    "digest" in metadata &&
    metadata.digest === digest(persistedText)
  ) {
    return metadata.source;
  }
  return persistedText;
}
