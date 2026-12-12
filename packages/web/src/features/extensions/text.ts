import { msg } from "@lingui/core/macro";
import type { I18n, MessageDescriptor } from "@lingui/core";

const labels = new Map<string, MessageDescriptor>([
  ["Yes", msg`Yes`],
  ["No", msg`No`],
  ["Confirm", msg`Confirm`],
  ["Cancel", msg`Cancel`],
  ["Continue", msg`Continue`],
  ["Retry", msg`Retry`],
  ["Save", msg`Save`],
  ["Close", msg`Close`],
]);

export function extensionText(i18n: I18n, raw: string) {
  const text = raw.replace(/\x1b\[[0-9;]*m/g, "");
  const label = labels.get(text);
  return label ? i18n._(label) : text;
}
