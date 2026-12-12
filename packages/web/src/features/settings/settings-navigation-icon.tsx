import type { ReactNode } from "react";
import type { SettingsSection } from "../workspace/store";

const shapes = {
  general: (
    <>
      <rect x="1.5" y="3.25" width="13" height="9.5" rx="4.75" />
      <circle cx="9.8" cy="8" r="2.45" />
    </>
  ),
  appearance: (
    <>
      <path d="M3 8.5 1.9 5.1a1.7 1.7 0 0 1 1.1-2.2l5.1-1.6a1.7 1.7 0 0 1 2.2 1.1l.65 2" />
      <rect x="4.75" y="4.5" width="9.25" height="9.75" rx="1.8" />
      <path d="M5 10.75h8.75" />
    </>
  ),
  notifications: (
    <path d="M8 2.1a4.1 4.1 0 0 0-4.1 4.1c0 2.1-.4 3.5-1.5 4.75-.42.5-.12 1.25.55 1.25h10.1c.67 0 .97-.75.55-1.25-1.1-1.25-1.5-2.65-1.5-4.75A4.1 4.1 0 0 0 8 2.1ZM6.5 14.05q1.5 1.05 3 0" />
  ),
  shortcuts: (
    <path d="M5.75 5.75H3.9a2.05 2.05 0 1 1 2.05-2.05v8.6a2.05 2.05 0 1 1-2.05-2.05h8.2a2.05 2.05 0 1 1-2.05 2.05V3.7a2.05 2.05 0 1 1 2.05 2.05H5.75Z" />
  ),
  remote: (
    <>
      <rect x="1.55" y="2.35" width="12.9" height="9.65" rx="1.9" />
      <path d="M8 12.25v1.8m-2.6 0h5.2M6.3 8.85l3.55-3.55m-3.05 0h3.05v3.05" />
    </>
  ),
  models: (
    <>
      <rect x="1.6" y="2.4" width="3.1" height="11.2" rx=".9" />
      <rect x="4.7" y="2.4" width="3.4" height="11.2" rx=".9" />
      <path d="m8.8 4.05 1.65-.48a.85.85 0 0 1 1.05.59l2.55 8.05a.85.85 0 0 1-.58 1.06l-1.65.48a.85.85 0 0 1-1.05-.59L8.22 5.11a.85.85 0 0 1 .58-1.06Z" />
    </>
  ),
  integrations: (
    <path d="m6.3 5.75 2.6-2.6a3 3 0 0 1 4.25 4.25L10.55 10m-.85.25-2.6 2.6a3 3 0 0 1-4.25-4.25L5.45 6M5.8 10.2l4.4-4.4" />
  ),
  plugins: (
    <path d="M2.35 6V4.85A1.5 1.5 0 0 1 3.85 3.35H6.4a1.6 1.6 0 0 1 3.2 0h2.55a1.5 1.5 0 0 1 1.5 1.5V7.4a1.6 1.6 0 0 0 0 3.2v2.05a1.5 1.5 0 0 1-1.5 1.5H9.6a1.6 1.6 0 0 0-3.2 0H3.85a1.5 1.5 0 0 1-1.5-1.5V9.2a1.6 1.6 0 0 0 0-3.2Z" />
  ),
  archived: (
    <path d="m1.65 9 1.9-5.35a1.6 1.6 0 0 1 1.5-1.05h5.9a1.6 1.6 0 0 1 1.5 1.05L14.35 9v2.6a1.8 1.8 0 0 1-1.8 1.8h-9.1a1.8 1.8 0 0 1-1.8-1.8ZM1.85 9h3.6l.8 1.6h3.5l.8-1.6h3.6" />
  ),
  cleanup: (
    <path d="m2.3 8.3 6.05-6.05a1.6 1.6 0 0 1 2.25 0l3 3a1.6 1.6 0 0 1 0 2.25L7.3 13.8H5.55L2.3 10.55a1.6 1.6 0 0 1 0-2.25ZM5.25 5.4l5.25 5.25m-3.2 3.15H14" />
  ),
} satisfies Record<SettingsSection, ReactNode>;

export function SettingsNavigationIcon({ section }: { section: SettingsSection }) {
  return (
    <svg
      aria-hidden="true"
      className="shrink-0"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[section]}
    </svg>
  );
}
