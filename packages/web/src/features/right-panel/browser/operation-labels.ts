import { useLingui } from "@lingui/react/macro";
import type { BrowserOperation } from "@pi-desktop/platform/desktop";

/** Agent 浏览器操作的进行时文案，状态栏和页面里的 Agent 光标共用。 */
export function useOperationLabels() {
  const { t } = useLingui();
  return {
    open: t`Opening browser tab`,
    close: t`Closing browser tab`,
    navigate: t`Navigating`,
    back: t`Going back`,
    snapshot: t`Reading the page`,
    find: t`Searching the page`,
    click: t`Clicking an element`,
    hover: t`Hovering over an element`,
    drag: t`Dragging an element`,
    type: t`Typing on the page`,
    fill: t`Filling a form`,
    select: t`Selecting an option`,
    press: t`Pressing a key`,
    dialog: t`Handling a dialog`,
    console: t`Reading console messages`,
    evaluate: t`Running a script on the page`,
    download: t`Downloading a file`,
    upload: t`Uploading files`,
    drop: t`Dropping onto an element`,
    resize: t`Resizing the page`,
    network: t`Reading network requests`,
    mouse: t`Using the mouse`,
    wait: t`Waiting on the page`,
    screenshot: t`Taking a screenshot`,
  } satisfies Record<BrowserOperation, string>;
}
