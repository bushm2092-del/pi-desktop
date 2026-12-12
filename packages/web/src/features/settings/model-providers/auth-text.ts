import type { I18n, MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";

// Match SDK display text only. Provider IDs and answers stay in their original form.
const messages = new Map<string, MessageDescriptor>([
  ["Browser login (default)", msg`Browser login (default)`],
  ["Copy code login (headless)", msg`Copy code login (headless)`],
  ["Device code login (headless)", msg`Device code login (headless)`],
  ["Sign in with browser (recommended)", msg`Sign in with browser (recommended)`],
  [
    "Sign in with device code (when signing in from another device)",
    msg`Sign in with device code (when signing in from another device)`,
  ],
  [
    "Paste the code Anthropic shows after you sign in:",
    msg`Paste the code Anthropic shows after you sign in:`,
  ],
  [
    "Complete login in your browser, or paste the authorization code / redirect URL here:",
    msg`Complete login in your browser, or paste the authorization code / redirect URL here:`,
  ],
  [
    "Complete sign-in in your browser, or paste the authorization code / redirect URL here:",
    msg`Complete sign-in in your browser, or paste the authorization code / redirect URL here:`,
  ],
  [
    "Complete login in your browser, or paste the final redirect URL here:",
    msg`Complete login in your browser, or paste the final redirect URL here:`,
  ],
  [
    "GitHub Enterprise URL/domain (blank for github.com)",
    msg`GitHub Enterprise URL/domain (blank for github.com)`,
  ],
  ["AWS credentials or bearer token", msg`AWS credentials or bearer token`],
  ["Bearer token", msg`Bearer token`],
  ["AWS profile", msg`AWS profile`],
  ["Existing AWS credential chain", msg`Existing AWS credential chain`],
  ["Enter Amazon Bedrock bearer token", msg`Enter Amazon Bedrock bearer token`],
  ["Enter AWS profile name", msg`Enter AWS profile name`],
  [
    "Configure AWS credentials, then press Enter to continue",
    msg`Configure AWS credentials, then press Enter to continue`,
  ],
  ["Google Cloud credentials", msg`Google Cloud credentials`],
  ["Application Default Credentials", msg`Application Default Credentials`],
  ["Service account credentials file", msg`Service account credentials file`],
  ["Enter Google Cloud project ID", msg`Enter Google Cloud project ID`],
  ["Enter Google Cloud location", msg`Enter Google Cloud location`],
  ["Enter service account credentials file path", msg`Enter service account credentials file path`],
  ["Enter Cloudflare account ID", msg`Enter Cloudflare account ID`],
  ["Enter Cloudflare AI Gateway ID", msg`Enter Cloudflare AI Gateway ID`],
]);

export function authText(i18n: I18n, text: string): string {
  const message = messages.get(text);
  if (message) return i18n._(message);
  {
    const provider = /^Select (.+) login method:$/.exec(text)?.[1];
    if (provider) return i18n._(msg`Select ${provider} login method:`);
  }
  {
    const provider = /^Select (.+) authentication method:$/.exec(text)?.[1];
    if (provider) return i18n._(msg`Select ${provider} authentication method:`);
  }
  {
    const provider = /^Sign in to (.+):$/.exec(text)?.[1];
    if (provider) return i18n._(msg`Sign in to ${provider}:`);
  }
  {
    const provider = /^Sign in with (.+)$/.exec(text)?.[1];
    if (provider) return i18n._(msg`Sign in with ${provider}`);
  }
  {
    const provider = /^Enter (.+) API key$/.exec(text)?.[1];
    if (provider) return i18n._(msg`Enter ${provider} API key`);
  }
  {
    const provider = /^(.+) API key$/.exec(text)?.[1];
    if (provider) return i18n._(msg`${provider} API key`);
  }
  return text;
}
