import type { ApplicationIssue } from "@pi-desktop/protocol";

type CoreErrorKind = "NotFound" | "Conflict" | "RunInProgress" | "InvalidDirectory" | "ModelUnavailable";

export class CoreError extends Error {
  constructor(
    readonly kind: CoreErrorKind,
    message: string,
    readonly issue: ApplicationIssue,
  ) {
    super(message);
    this.name = "CoreError";
  }
}
