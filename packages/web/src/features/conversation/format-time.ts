import type { I18n } from "@lingui/core";
import { msg } from "@lingui/core/macro";

const DAY_MS = 86_400_000;
const startOfDay = (timestamp: number) => new Date(timestamp).setHours(0, 0, 0, 0);
const daysBetween = (timestamp: number, now: number) =>
  Math.round((startOfDay(now) - startOfDay(timestamp)) / DAY_MS);

export function formatClock(timestamp: number, locale: string) {
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(timestamp);
}

export function formatDay(timestamp: number, i18n: I18n, now = Date.now()) {
  const days = daysBetween(timestamp, now);
  if (days === 0) return i18n._(msg`Today`);
  if (days === 1) return i18n._(msg`Yesterday`);
  if (days > 1 && days < 7)
    return new Intl.DateTimeFormat(i18n.locale, { weekday: "long" }).format(timestamp);

  const year = new Date(timestamp).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric";
  return new Intl.DateTimeFormat(i18n.locale, { year, month: "short", day: "numeric" }).format(timestamp);
}

export function formatMessageTime(timestamp: number, i18n: I18n, now = Date.now()) {
  const time = formatClock(timestamp, i18n.locale);
  if (daysBetween(timestamp, now) === 0) return time;
  const day = formatDay(timestamp, i18n, now);
  return i18n._(msg`${day}, ${time}`);
}

export function needsTimeSeparator(previous: number | undefined, current: number) {
  return (
    previous === undefined || startOfDay(previous) !== startOfDay(current) || current - previous > 30 * 60_000
  );
}

export function formatDuration(ms: number, locale: string) {
  const elapsed = Math.max(0, Math.floor(ms));
  const format = (value: number, unit: "hour" | "minute" | "second", fractionDigits = 0) =>
    new Intl.NumberFormat(locale, {
      style: "unit",
      unit,
      unitDisplay: "narrow",
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(value);
  if (elapsed < 1000) return format(Math.floor(elapsed / 100) / 10, "second", 1);

  const totalSeconds = Math.floor(elapsed / 1000);
  const parts = [
    [Math.floor(totalSeconds / 3600), "hour"],
    [Math.floor((totalSeconds % 3600) / 60), "minute"],
    [totalSeconds % 60, "second"],
  ] as const;
  return parts
    .filter(([value]) => value > 0)
    .map(([value, unit]) => format(value, unit))
    .join(" ");
}
