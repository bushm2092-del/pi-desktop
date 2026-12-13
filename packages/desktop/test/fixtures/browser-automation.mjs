import assert from "node:assert/strict";
import { once } from "node:events";
import { rmSync } from "node:fs";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { app, BrowserWindow, nativeTheme, webContents } from "electron";
import { connect } from "../../../server/test/support/peer.mjs";
import { fixtureModel, startProvider } from "../../../server/test/support/provider.mjs";

const root = await mkdtemp(join(tmpdir(), "pi-browser-e2e-"));
app.setPath("userData", root);
process.env.PI_DESKTOP_DB = join(root, "workspace.sqlite");
process.env.PI_DESKTOP_CONFIG = join(root, "config.json");
process.env.PI_CODING_AGENT_DIR = join(root, "agent");
process.env.PI_CODING_AGENT_SESSION_DIR = join(root, "sessions");
await writeFile(
  process.env.PI_DESKTOP_CONFIG,
  JSON.stringify({ conversationWorkspaceRoot: join(root, "workspaces") }),
);

const operations = new Map();
function codemodeCall({ id, name, args }) {
  if (name === "codemode") return { id, name, args };
  const code = `const result = await tools.browser_dispatch({operation: ${JSON.stringify(name)}, args: ${JSON.stringify(args)}});
text(result.content.filter((block) => block.type === "text").map((block) => block.text).join("\\n"));
for (const block of result.content) if (block.type === "image") image(block);`;
  return { id, name: "codemode", args: { code } };
}
const provider = await startProvider(process.env.PI_CODING_AGENT_DIR, (text, body) => {
  const operation = operations.get(text);
  if (!operation) return;
  return body.tools?.some(({ function: tool }) => tool.name === operation.name)
    ? operation
    : codemodeCall(operation);
});
const submissions = [];
const site = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const page = path === "/a" ? "A" : "B";
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (path === "/submitted" && req.method === "POST") {
    let body = "";
    for await (const chunk of req) body += chunk;
    submissions.push(Object.fromEntries(new URLSearchParams(body)));
    res.end("<!doctype html><p>Form submitted</p>");
    return;
  }
  if (path === "/fixture-download") {
    res.setHeader("Content-Disposition", 'attachment; filename="result.txt"');
    res.end("Fixture download");
    return;
  }
  if (path === "/slow-document") {
    res.end('<!doctype html><h1>Ready</h1><img src="/slow-image">');
    return;
  }
  if (path === "/slow-image") {
    const timer = setTimeout(() => res.end(), 5000);
    res.on("close", () => clearTimeout(timer));
    return;
  }
  if (path === "/form") {
    res.end(`<!doctype html><form action="/submitted" method="post">
      <label>Full name <input name="name" required></label>
      <label>Email address <input name="email" type="email" required></label>
      <button type="submit">Submit form</button>
    </form>`);
    return;
  }
  res.end(`<!doctype html><title>Fixture ${page}</title><h1>Fixture ${page}</h1>
    <button onclick="this.textContent='Clicked ${page}'">Save ${page}</button>
    <form onsubmit="event.preventDefault(); document.querySelector('output').textContent = 'Submitted: ' + this.elements.namedItem('name').value">
      <label>Name <input name="name" oninput="document.querySelector('output').textContent = this.value"></label>
      <button type="submit">Submit name</button>
    </form><output></output><input type="file" multiple hidden><button onclick="document.querySelector('input[type=file]').click()">Choose files</button>
    <select aria-label="Mode"><option value="fast">Fast</option><option value="slow">Slow</option></select>
    <button onclick="alert('fixture dialog')">Show dialog</button>
    <a href="/fixture-download" download>Download result</a><a href="/b" target="_blank">Open popup</a>
    ${page === "A" ? '<iframe src="/form" title="Embedded form"></iframe>' : ""}`);
});
site.listen(0, "127.0.0.1");
await once(site, "listening");
const origin = `http://127.0.0.1:${site.address().port}`;

async function until(read, description) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const value = await read();
    if (value) return value;
    await sleep(50);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

async function verify() {
  let peer;
  try {
    await import("../../dist/main.js");
    const window = await until(
      () =>
        BrowserWindow.getAllWindows().find(
          (window) => window.isVisible() && window.webContents.getURL().startsWith("http"),
        ),
      "the desktop workspace",
    );
    const evaluate = (source) => window.webContents.executeJavaScript(source).catch(error => { throw new Error(source, { cause: error }); });
    const [token, nativeFolderToken] = await until(async () => {
      const info = await evaluate(`[...document.querySelectorAll('meta')].map(m => [m.name,m.content])`);
      const workspace = info.find(([name]) => name === "pi-rpc-token")?.[1];
      return workspace && [workspace, await evaluate("window.piDesktopAppearance.nativeFolderToken")];
    }, "desktop RPC credentials");
    peer = await connect(window.webContents.getURL());
    async function rpc(method, params) {
      const response = await peer.request(method, params);
      assert.ok("result" in response, JSON.stringify(response));
      return response.result;
    }
    const session = await rpc("system.initialize", { token, nativeFolderToken });
    assert.equal(session.nativeFolders, true);
    const thread = await rpc("threads.create", { projectId: null });
    const project = await rpc("projects.create", { name: "Browser fixture project", path: root });
    const projectThread = await rpc("threads.create", { projectId: project.id });
    await rpc("threads.update", { id: projectThread.id, title: "Browser fixture chat" });
    await rpc("workspace.update", { activeThreadId: thread.id });
    async function loadWorkspace(locale, theme) {
      await rpc("settings.update", { locale, theme });
      const reloaded = once(window.webContents, "did-finish-load");
      window.webContents.reload();
      await reloaded;
      await until(
        () => evaluate(`document.documentElement.dataset.theme === ${JSON.stringify(theme)}
          && Boolean(document.querySelector('[data-app-action-sidebar-thread-selected="true"]'))`),
        "active conversation and theme",
      );
    }
    async function openPlugins(settingsLabel, pluginsLabel, builtinsLabel) {
      await evaluate(`document.querySelector('button[aria-label="${settingsLabel}"]').click()`);
      await until(() => evaluate(`(() => {
        const section = [...document.querySelectorAll('nav[aria-label="${settingsLabel}"] button')]
          .find(button => button.textContent.trim() === ${JSON.stringify(pluginsLabel)});
        section?.click();
        return Boolean(section);
      })()`), pluginsLabel);
      await until(() => evaluate(`(() => {
        const tab = [...document.querySelectorAll('[role="tab"]')]
          .find(item => item.textContent.trim() === ${JSON.stringify(builtinsLabel)});
        tab?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
        return Boolean(tab);
      })()`), builtinsLabel);
    }
    const checkedSwitch = (label, checked) => `button[role="switch"][aria-label="${label}"][aria-checked="${checked}"]:enabled`;
    const waitSwitch = (label, checked) => until(
      () => evaluate(`Boolean(document.querySelector(${JSON.stringify(checkedSwitch(label, checked))}))`),
      `${label} switch set to ${checked}`,
    );
    async function toggleSwitch(label, checked) {
      await waitSwitch(label, !checked);
      await evaluate(`document.querySelector(${JSON.stringify(checkedSwitch(label, !checked))}).click()`);
      await waitSwitch(label, checked);
    }
    const browserNavigation = '#app-shell-sidebar button[data-sidebar-destination="builtin:browser"]';
    const browserHeader = "[data-app-shell-titlebar] [data-browser-workspace-header]";
    const overviewBackButton = `${browserHeader} button:is([aria-label="Back to browser overview"], [aria-label="返回浏览器总览"])`;
    const openOverview = () => evaluate(`(() => {
      const sidebar = document.querySelector('${browserNavigation}')?.closest('aside');
      if (sidebar && !sidebar.inert) {
        document.querySelector('${browserNavigation}').click();
      } else {
        document.querySelector('${overviewBackButton}')?.click();
      }
    })()`);
    const chatWidth = () => evaluate(`document.querySelector('main[data-app-shell-main-surface]').offsetWidth`);
    function exitOverview() {
      window.webContents.sendInputEvent({ type: "keyDown", keyCode: "Escape" });
      window.webContents.sendInputEvent({ type: "keyUp", keyCode: "Escape" });
    }
    const assertBrowserMainArea = async () => {
      assert.ok(await evaluate(`(() => {
        const sidebar = document.querySelector('#app-shell-sidebar').closest('aside');
        const sidebarBounds = sidebar.getBoundingClientRect();
        const frame = document.querySelector('[data-app-shell-frame]').getBoundingClientRect();
        const panel = document.querySelector('#app-shell-right-panel').getBoundingClientRect();
        const header = document.querySelector('${browserHeader}').getBoundingClientRect();
        return !sidebar.inert && sidebarBounds.width > 0
          && document.querySelector('${browserNavigation}').getAttribute('aria-current') === "page"
          && Math.abs(panel.left - sidebarBounds.right) < 1
          && Math.abs(header.left - panel.left) < 1
          && Math.abs(panel.right - frame.right) < 1
          && !document.querySelector('#app-shell-right-panel [role="separator"]');
      })()`), "the browser occupies the main content area beside the existing sidebar");
      assert.equal(await chatWidth(), 0, "the browser replaces the chat while the workspace is open");
    };
    const assertOverviewBackground = async (label) => {
      assert.ok(await evaluate(`getComputedStyle(document.querySelector('section[aria-label="${label}"]')).backgroundColor
        === getComputedStyle(document.querySelector('[data-app-shell-surface-backing]')).backgroundColor`));
    };
    const visibleTab = () =>
      evaluate(
        `document.querySelector('[data-app-shell-tab-panel-controller="right"]:not([hidden])')?.dataset.tabId`,
      );
    const originalSpace = '[data-browser-project="unassigned"] [data-browser-session="home"] button[data-browser-space]';
    const workspaceTabs = () => evaluate(`[...document.querySelectorAll('${browserHeader} [data-app-shell-tab-controller="right"]')]
      .map(tab => tab.dataset.tabId)`);
    const workspaceAddButton = (label) => `document.querySelector('${browserHeader} button[aria-label="${label}"]')`;
    async function addWorkspaceTab(label, previous) {
      await evaluate(`${workspaceAddButton(label)}.click()`);
      return until(async () => {
        const tabId = await visibleTab();
        return tabId && tabId !== previous && tabId;
      }, "the new browser tab becomes active");
    }
    async function addBrowserTab(label) {
      const button = `[...document.querySelectorAll('section button')]
        .find(button => button.textContent.trim() === ${JSON.stringify(label)})`;
      await until(() => evaluate(`Boolean(${button})`), label);
      await evaluate(`${button}.click()`);
    }

    function clickToRegisterBrowser(button, previous) {
      return evaluate(`new Promise((resolve, reject) => {
        const unsubscribe = window.piDesktopBrowser.automation.onEvent(event => {
          const visible = document.querySelector('[data-browser-page]:not([hidden])');
          if (event.type !== "tab" || !event.browserId || event.tabId !== visible?.dataset.tabId
            || event.tabId === ${JSON.stringify(previous)}) return;
          clearTimeout(deadline);
          unsubscribe();
          resolve(event.tabId);
        });
        const deadline = setTimeout(() => {
          unsubscribe();
          reject(new Error("Timed out waiting for the session browser to register"));
        }, 10000);
        ${button}.click();
      })`);
    }
    async function openSessionBrowser(label) {
      await evaluate(`document.querySelector('[data-app-shell-titlebar] button[aria-controls="app-shell-right-panel"]').click()`);
      const browser = `[...document.querySelectorAll('[data-new-tab-scroll-root] button')]
        .find(button => button.textContent.trim() === ${JSON.stringify(label)})`;
      await until(() => evaluate(`Boolean(${browser})`), "browser launcher from the conversation");
      await clickToRegisterBrowser(browser);
    }
    await loadWorkspace("en", "dark");
    const sidebarTrigger = "[data-app-shell-sidebar-trigger]";
    await evaluate(`document.querySelector('${sidebarTrigger}').click()`);
    assert.ok(await evaluate(`(() => {
      const sidebar = document.querySelector("#app-shell-sidebar").closest("aside");
      return sidebar.inert && sidebar.getBoundingClientRect().width === 0;
    })()`), "collapsing the sidebar frees its full width");
    await evaluate(`document.querySelector('${sidebarTrigger}').click()`);
    assert.equal(await evaluate(`document.querySelector('${browserNavigation}').textContent.trim()`), "Browser");
    assert.equal(await evaluate(`document.querySelector('[data-app-shell-titlebar] button[aria-label="Space overview"]')`), null);
    await openOverview();
    await until(() => evaluate(`Boolean(document.querySelector('section[aria-label="Browser spaces"]'))`), "English overview");
    assert.equal(await evaluate(`document.querySelector('${browserHeader} button')`), null,
      "the overview header has no action buttons");
    assert.ok(await evaluate(`(() => {
      const centerY = ({ top, height }) => top + height / 2;
      const title = document.querySelector('${browserHeader} h2').getBoundingClientRect();
      const toggle = document.querySelector('${sidebarTrigger}').getBoundingClientRect();
      return Math.abs(centerY(title) - centerY(toggle)) < 1;
    })()`), "the overview title and sidebar toggle share a vertical center");
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('${browserHeader}'), '::after').content`), '""',
      "the expanded sidebar leaves the divider under the overview header");
    await assertOverviewBackground("Browser spaces");
    await assertBrowserMainArea();
    await evaluate(`document.querySelector('${sidebarTrigger}').click()`);
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-app-shell-titlebar]'), '::after').content`), '""',
      "the collapsed sidebar extends the divider across the title bar");
    await evaluate(`document.querySelector('${sidebarTrigger}').click()`);
    exitOverview();
    await until(() => evaluate(`document.querySelector('#app-shell-right-panel').hidden`), "overview restores the closed panel");
    assert.ok(await evaluate(`Boolean(document.querySelector('[data-app-shell-sidebar-trigger][aria-expanded="true"]'))`),
      "closing the browser workspace restores the expanded chat sidebar");
    await openOverview();
    await addBrowserTab("New browser tab");
    const originalTab = await until(visibleTab, "creating a standalone browser opens it immediately");
    assert.equal((await rpc("workspace.get", {})).activeThreadId, thread.id);
    await assertBrowserMainArea();
    assert.equal(await evaluate(`Boolean(document.querySelector('[data-browser-session-source]'))`), false);
    const standaloneGuest = await evaluate(`document.querySelector('[data-tab-id="${originalTab}"] webview').getWebContentsId()`);
    const newLocalTab = await addWorkspaceTab("Add tab", originalTab);
    assert.deepEqual(await workspaceTabs(), [originalTab, newLocalTab]);
    await openOverview();
    assert.equal(await evaluate(`document.querySelectorAll('${originalSpace}').length`), 1);
    assert.match(await evaluate(`document.querySelector('${originalSpace}').textContent`), /2 pages/);
    await evaluate(`document.querySelector('${originalSpace}').click()`);
    assert.equal(await visibleTab(), newLocalTab, "the overview returns to the last viewed tab in the same space");
    await evaluate(`document.querySelector('${browserHeader} [data-tab-id="${newLocalTab}"] [data-app-shell-tab-close-button]').click()`);
    assert.equal(await visibleTab(), originalTab, "closing the new tab returns to its sibling");
    await evaluate(`document.querySelector('button[aria-label="Close browser workspace"]').click()`);
    await until(() => chatWidth(), "closing the browser workspace restores the chat");
    await evaluate(`document.querySelector('[role="listitem"][aria-label="Browser fixture project"] [role="button"][aria-expanded="false"]').click()`);
    await until(() => evaluate(`(() => {
      const button = [...document.querySelectorAll('button[data-interactive-row-button]')]
        .find(button => button.textContent.includes('Browser fixture chat'));
      button?.click();
      return Boolean(button);
    })()`), "project conversation in sidebar");
    await openSessionBrowser("Browser");
    const projectTab = await until(visibleTab, "project browser tab");
    assert.notEqual(projectTab, originalTab);
    assert.ok(await chatWidth(), "launching a browser from a conversation preserves the split view");
    assert.equal(await evaluate(`document.querySelector('${browserNavigation}').getAttribute('aria-current')`), null);
    assert.equal(await evaluate(`Boolean(document.querySelector('[data-new-tab-scroll-root]'))`), false,
      "the browser replaces the launcher in the existing panel");
    const projectGuest = await evaluate(`document.querySelector('[data-tab-id="${projectTab}"] webview').getWebContentsId()`);
    const projectGroup = `[data-browser-project="${project.id}"]`;
    const projectSession = `${projectGroup} [data-browser-session="${projectThread.id}"]`;
    await openOverview();
    await until(() => evaluate(`Boolean(document.querySelector('${projectSession} button[data-browser-space]'))`), "session browser listed in overview");
    await evaluate(`document.querySelector('${projectSession} button[data-browser-space]').click()`);
    assert.equal(await visibleTab(), projectTab);
    assert.equal(await evaluate(`document.querySelector('[data-tab-id="${projectTab}"] webview').getWebContentsId()`), projectGuest);
    assert.equal(await evaluate(`document.querySelector('[data-browser-session-source]').dataset.browserSessionSource`), projectThread.id);
    await until(async () => (await rpc("workspace.get", {})).activeThreadId === projectThread.id, "project conversation selected");
    const backToOverview = `${browserHeader} button[aria-label="Back to browser overview"]`;
    assert.ok(await evaluate(`(() => {
      const back = document.querySelector('${backToOverview}');
      const firstTab = document.querySelector('${browserHeader} [role="tab"]');
      if (!back || !firstTab) return false;
      const { x, y, width, height } = back.getBoundingClientRect();
      return x + width <= firstTab.getBoundingClientRect().x
        && document.elementFromPoint(x + width / 2, y + height / 2)?.closest('${backToOverview}') === back;
    })()`), "the return button is clickable before the first tab in the window header");
    await evaluate(`document.querySelector('${backToOverview}').click()`);
    await until(() => evaluate(`document.querySelector('${projectGroup} h3')?.textContent.trim() === "Browser fixture project"
      && document.querySelector('${projectSession} [data-browser-space-source]')?.textContent.trim() === "Browser fixture chat"`),
      "project heading and browser card source");
    assert.equal(await evaluate(`document.querySelector('${browserHeader} h2').textContent.trim()`), "2 browser spaces");
    assert.equal(await evaluate(`Boolean(document.querySelector('[data-browser-session="home"] [data-browser-space-source]'))`), false,
      "standalone browsers only need the project group heading when there are no chat subgroups");
    await evaluate(`document.querySelector('${originalSpace}').click()`);
    await until(async () => (await visibleTab()) === originalTab, "the overview opens the original tab");
    assert.equal(await evaluate(`document.querySelector('[data-tab-id="${originalTab}"] webview').getWebContentsId()`), standaloneGuest);
    await openOverview();
    await evaluate(`document.querySelector('${projectSession} button[data-browser-space]').click()`);
    assert.equal(await visibleTab(), projectTab);
    assert.equal(await chatWidth(), 0, "viewing a session-sourced page stays in the browser workspace");
    assert.equal((await rpc("workspace.get", {})).activeThreadId, projectThread.id, "browsing never changes the active chat");
    await evaluate(`document.querySelector('button[aria-label="Close browser workspace"]').click()`);
    await openPlugins("Settings", "Plugins", "Built-in capabilities");
    await waitSwitch("CodeMode", true);
    await toggleSwitch("Browser automation", false);
    assert.equal((await rpc("settings.get", {})).browserAutomationEnabled, false);
    await toggleSwitch("Browser automation", true);
    await toggleSwitch("CodeMode", false);
    await rpc("workspace.update", { activeThreadId: thread.id });
    await loadWorkspace("zh-CN", "light");

    let next = 1;
    async function startTool(name, args) {
      const id = `browser-fixture-${next++}`;
      operations.set(id, { id, name, args });
      const after = peer.frames.length;
      const chat = await rpc("chat.send", { threadId: thread.id, text: id, model: fixtureModel });
      return { after, chat };
    }
    async function finishTool({ after, chat }, expected = "done") {
      await peer.waitFrame(
        ({ method, params }) => method === "chat.finished" && params.message.id === chat.assistantMessage.id,
        after,
        45_000,
      );
      const tool = peer.frames
        .slice(after)
        .findLast(
          ({ method, params }) => method === "chat.tool" && params.messageId === chat.assistantMessage.id,
        )?.params.tool;
      assert.equal(tool?.status, expected, JSON.stringify(tool));
      const request = provider.requests.at(-1);
      const content = request.messages.findLast(({ role }) => role === "tool")?.content;
      const output = typeof content === "string" ? content.replace(/^Script (?:completed|failed)\nWall time[^\n]*\nOutput:\n+/, "") : content;
      return { tool, request, output };
    }
    async function run(name, args) {
      return finishTool(await startTool(name, args));
    }
    async function enterSpace(name, expectedTitle) {
      await openOverview();
      const card = `[...document.querySelectorAll('section[aria-label="浏览空间"] button[data-browser-space]')]
        .find(button => button.querySelector('strong')?.textContent === ${JSON.stringify(name)})`;
      await until(() => evaluate(`Boolean(${card})`), name);
      if (expectedTitle) {
        assert.ok(await evaluate(`${card}?.textContent.includes(${JSON.stringify(expectedTitle)})`), "card previews the last viewed page");
      }
      if (name === "Visible result") {
        await evaluate(`${card}.scrollIntoView({ block: "center" })`);
        await until(() => evaluate(`${card}?.querySelector('img')?.naturalWidth > 0`), "retained page thumbnail");
      }
      await evaluate(`${card}.click()`);
    }
    const browserToolNames = (request) =>
      request.tools.map(({ function: tool }) => tool.name).filter((name) => name.startsWith("browser_"));
    const direct = await run("browser_list_spaces", {});
    assert.ok(Array.isArray(JSON.parse(direct.output)));
    assert.ok(browserToolNames(direct.request).includes("browser_list_spaces"));
    assert.ok(!direct.request.tools.some(({ function: tool }) => tool.name === "codemode"));
    await openPlugins("设置", "插件", "内置能力");
    await waitSwitch("浏览器自动化", true);
    await toggleSwitch("CodeMode", true);
    assert.equal((await rpc("settings.get", {})).codeModeEnabled, true);
    await evaluate(`document.querySelector('[role="dialog"] button[aria-label="关闭"]').click()`);
    console.log("Plugin settings and direct browser calls passed in Electron.");

    const firstRequest = provider.requests.length;
    const workspace = await run("browser_create_workspace", { name: "Two tabs" });
    const initial = provider.requests[firstRequest];
    assert.deepEqual(browserToolNames(initial), []);
    const codemode = initial.tools.find(({ function: tool }) => tool.name === "codemode");
    assert.ok(codemode, "browser tools are reached through codemode");
    assert.doesNotMatch(codemode.function.description, /browser_open_tab|browser_dispatch/);
    assert.match(codemode.function.description, /page\.keyboard\.paste/);
    assert.match(codemode.function.description, /taskSpace/);
    const { browserId } = JSON.parse(workspace.output);
    const a = JSON.parse((await run("browser_open_tab", { browserId, url: origin + "/a" })).output).tabId;
    assert.notEqual(await visibleTab(), a);
    await enterSpace("Two tabs");
    const b = JSON.parse((await run("browser_open_tab", { browserId, url: origin + "/b" })).output).tabId;
    assert.equal(await visibleTab(), b);
    await openOverview();
    await assertOverviewBackground("浏览空间");
    await assertBrowserMainArea();
    await addBrowserTab("新建浏览器标签页");
    const localTab = await until(visibleTab, "the localized create action opens the new browser tab");
    assert.ok(localTab !== a && localTab !== b);
    await run("browser_snapshot", { tabId: a });
    await enterSpace("Two tabs", "Fixture B");
    assert.equal(await visibleTab(), b, "background activity preserves the user's page in this space");
    const tabGuest = () =>
      evaluate(`document.querySelector('[data-tab-id=${JSON.stringify(b)}] webview').getWebContentsId()`);
    const browserGuestId = await tabGuest();
    await openOverview();
    assert.equal(await visibleTab(), undefined);
    assert.equal(await evaluate(`document.querySelector('${browserHeader} button')`), null,
      "the localized overview header has no action buttons");
    await assertBrowserMainArea();
    exitOverview();
    await until(chatWidth, "the chat after exiting the overview");
    await enterSpace("Two tabs", "Fixture B");
    assert.equal(await visibleTab(), b);
    assert.equal(await tabGuest(), browserGuestId);
    assert.equal(await chatWidth(), 0);
    const listed = JSON.parse((await run("browser_list_tabs", { browserId })).output).tabs;
    assert.deepEqual(
      listed.map(({ tabId, visible }) => [tabId, visible]),
      [
        [a, false],
        [b, true],
      ],
    );
    // One script reads every tab, so a browsing sequence costs a single model turn.
    const batch = await run("codemode", {
      code: `const { tabs } = JSON.parse((await tools.browser_dispatch({operation: "browser_list_tabs", args: { browserId: ${JSON.stringify(browserId)} }})).content[0].text);
const pages = [];
for (const { tabId } of tabs) pages.push((await tools.browser_dispatch({operation:"browser_snapshot", args:{ tabId }})).content.at(-1).text);
text(JSON.stringify(pages.map((page) => /Fixture [AB]/.exec(page)?.[0])));`,
    });
    assert.equal(batch.output, '["Fixture A","Fixture B"]');
    const draft = "Unsent user draft";
    const composerSelector = "[data-composer-input] .cm-content";
    const focusComposer = () =>
      evaluate(`document.querySelector(${JSON.stringify(composerSelector)}).focus()`);
    await evaluate(`document.querySelector('button[aria-label="关闭浏览器工作区"]').click()`);
    const backgroundGuest = webContents.fromId(browserGuestId);
    await until(() => backgroundGuest.executeJavaScript("innerWidth > 0 && innerHeight > 0"), "the background browser keeps its viewport");
    await focusComposer();
    const rendererDebugger = window.webContents.debugger;
    rendererDebugger.attach("1.3");
    try {
      await rendererDebugger.sendCommand("Input.insertText", { text: draft });
    } finally {
      rendererDebugger.detach();
    }
    const composerText = () =>
      evaluate(`document.querySelector(${JSON.stringify(composerSelector + " .cm-line")}).textContent`);
    await until(async () => (await composerText()) === draft, "the seeded composer draft");
    await enterSpace("Two tabs", "Fixture B");
    const editable = (snapshot) => ({
      snapshotId: /"snapshotId":"([^"]+)"/.exec(snapshot)?.[1],
      target: /textbox "Name"[^\n]*?\[ref=(e\d+)\]/.exec(snapshot)?.[1],
    });
    const firstInput = editable((await run("browser_snapshot", { tabId: b })).output);
    await run("browser_type", { tabId: b, ...firstInput, text: "浏览器自动化测试", submit: true });
    assert.equal(await composerText(), draft);
    assert.match((await run("browser_snapshot", { tabId: b })).output, /Submitted: 浏览器自动化测试/);

    const freshField = editable((await run("browser_snapshot", { tabId: a })).output);
    assert.equal(await visibleTab(), a, "a snapshot foregrounds its tab within the current agent space");
    await run("browser_fill_form", {
      tabId: a,
      snapshotId: freshField.snapshotId,
      fields: [{ name: "Name", target: freshField.target, type: "textbox", value: "First form input" }],
    });
    assert.equal(await composerText(), draft);
    assert.match((await run("browser_snapshot", { tabId: a })).output, /First form input/);

    const snapshot = await run("browser_snapshot", { tabId: a });
    assert.equal(await visibleTab(), a);
    const snapshotId = /"snapshotId":"([^"]+)"/.exec(snapshot.output)?.[1];
    const target = /button "Save A" \[ref=(e\d+)\]/.exec(snapshot.output)?.[1];
    assert.ok(snapshotId && target, snapshot.output);
    const mismatch = await finishTool(
      await startTool("browser_click", { tabId: b, snapshotId, target }),
      "failed",
    );
    assert.match(mismatch.tool.output, /Read a fresh snapshot/);
    await run("browser_click", { tabId: a, snapshotId, target });
    await run("browser_wait_for", { tabId: a, text: "Clicked A" });
    const input = editable((await run("browser_snapshot", { tabId: a })).output);
    assert.ok(input.snapshotId && input.target);
    await run("browser_type", { tabId: a, ...input, text: "Typed A" });
    const field = editable((await run("browser_snapshot", { tabId: a })).output);
    await run("browser_fill_form", {
      tabId: a,
      snapshotId: field.snapshotId,
      fields: [{ name: "Name", target: field.target, type: "textbox", value: "Filled A" }],
    });
    await run("browser_wait_for", { tabId: a, text: "Filled A" });
    // References outlive input actions: several actions follow one snapshot, with or without its id.
    const known = await run("browser_snapshot", { tabId: a });
    const nameRef = /textbox "Name"[^\n]*?\[ref=(e\d+)\]/.exec(known.output)?.[1];
    const submitRef = /button "Submit name"[^\n]*?\[ref=(e\d+)\]/.exec(known.output)?.[1];
    assert.ok(nameRef && submitRef, known.output);
    const typed = await run("browser_type", { tabId: a, target: nameRef, text: "Persisted" });
    assert.doesNotMatch(typed.output, /\[Snapshot\]/, "actions do not attach a snapshot file link");
    assert.match(typed.output, /"receipt":\{"url":"[^"]+","title":/, "actions report a receipt");
    assert.doesNotMatch(known.output, /"receipt"/, "reading the page has no receipt");
    await run("browser_click", { tabId: a, target: submitRef });
    await run("browser_wait_for", { tabId: a, text: "Submitted: Persisted" });
    // A search adds its references to the tab's set instead of replacing the full snapshot's.
    const found = await run("browser_find", { tabId: a, text: "Submit name" });
    assert.match(found.output, /ref=e\d+/);
    await run("browser_type", { tabId: a, target: nameRef, text: "After find" });
    await run("browser_wait_for", { tabId: a, text: "After find" });
    const slowUrl = origin + "/slow-document";
    await run("browser_navigate", { tabId: a, url: slowUrl, waitUntil: "domcontentloaded", timeout: 2000 });
    const timedOut = await finishTool(await startTool("browser_navigate", {
      tabId: a, url: slowUrl, waitUntil: "load", timeout: 1000,
    }), "failed");
    assert.match(timedOut.tool.output, /Navigation timed out waiting for load; committed=true/);
    const navigated = await run("browser_navigate", { tabId: a, url: origin + "/a" });
    assert.match(navigated.output, /"navigated":true/, "the receipt reports a navigation");
    const stale = await finishTool(await startTool("browser_click", { tabId: a, target: submitRef }), "failed");
    assert.match(stale.tool.output, /Read a fresh snapshot/, "navigation invalidates element references");
    async function framedTarget(label) {
      const { output } = await run("browser_snapshot", { tabId: a });
      const snapshotId = /"snapshotId":"([^"]+)"/.exec(output)?.[1];
      const line = output.split("\n").find((line) => line.includes(`"${label}"`));
      const target = line?.match(/\[ref=(f\d+e\d+)\]/)?.[1];
      assert.ok(snapshotId && target, output);
      return { snapshotId, target };
    }
    const fullName = await framedTarget("Full name");
    await run("browser_type", { tabId: a, ...fullName, text: "Ada Lovelace" });
    const email = await framedTarget("Email address");
    await run("browser_fill_form", {
      tabId: a,
      snapshotId: email.snapshotId,
      fields: [{ name: "Email address", target: email.target, type: "textbox", value: "ada@example.test" }],
    });
    await run("browser_click", { tabId: a, ...(await framedTarget("Submit form")) });
    const receipt = await run("browser_snapshot", { tabId: a });
    assert.match(receipt.output, /Form submitted/);
    assert.deepEqual(submissions, [{ name: "Ada Lovelace", email: "ada@example.test" }]);
    const screenshot = await run("browser_screenshot", { tabId: a });
    assert.ok(
      JSON.stringify(screenshot.request.messages).includes("data:image/png;base64,"),
      "The model received the screenshot",
    );
    const waiting = await startTool("browser_wait_for", { tabId: a, time: 15 });
    await until(
      () => evaluate(`Boolean(document.querySelector('[role=tab][aria-busy=true]'))`),
      "busy browser tab",
    );
    const findButton = (labels) =>
      `[...document.querySelectorAll('button')].find(button => ${JSON.stringify(labels)}.includes(button.textContent))`;
    // The status bar renders after the control state reaches the panel, which can trail the chat events.
    const clickButton = async (labels) => {
      await until(() => evaluate(`Boolean(${findButton(labels)})`), `the ${labels[0]} button`);
      return evaluate(`${findButton(labels)}.click()`);
    };
    await clickButton(["Take over", "接管"]);
    const interrupted = await finishTool(waiting, "failed");
    assert.match(interrupted.tool.output, /user took control/);
    const paused = await startTool("browser_snapshot", { tabId: a });
    await peer.waitFrame(
      ({ method, params }) =>
        method === "chat.tool" &&
        params.messageId === paused.chat.assistantMessage.id &&
        params.tool.name === "codemode" &&
        params.tool.status === "running",
      paused.after,
    );
    assert.equal(
      peer.frames.slice(paused.after).some(({ method }) => method === "chat.finished"),
      false,
    );
    await clickButton(["Return to Agent", "交还给 Agent"]);
    await finishTool(paused);
    await run("browser_navigate", { tabId: b, url: origin + "/a" });
    assert.equal(await visibleTab(), b);
    const handoff = await startTool("browser_handoff", { browserId, reason: "Complete the fixture step" });
    await until(
      () =>
        evaluate(
          `Array.from(document.querySelectorAll('[role=status]')).some(element => element.textContent.includes('Complete the fixture step'))`,
        ),
      "user handoff",
    );
    assert.equal(
      peer.frames.slice(handoff.after).some(({ method }) => method === "chat.finished"),
      false,
    );
    const guestId = await evaluate(
      `document.querySelector('[data-app-shell-tab-panel-controller="right"]:not([hidden]) webview').getWebContentsId()`,
    );
    const guest = webContents.fromId(guestId);
    assert.ok(guest);
    const inputPosition = await guest.executeJavaScript(`(() => {
      const { x, y, width, height } = document.querySelector('input').getBoundingClientRect();
      return { x: Math.floor(x + width / 2), y: Math.floor(y + height / 2) };
    })()`);
    assert.equal(guest.debugger.isAttached(), false, "Agent released the WebView debugger during handoff");
    const debuggerSession = guest.debugger;
    debuggerSession.attach("1.3");
    try {
      const click = { ...inputPosition, button: "left", clickCount: 1 };
      await debuggerSession.sendCommand("Input.dispatchMouseEvent", { ...click, type: "mousePressed" });
      await debuggerSession.sendCommand("Input.dispatchMouseEvent", { ...click, type: "mouseReleased" });
    } finally {
      debuggerSession.detach();
    }
    await until(
      () => guest.executeJavaScript("document.activeElement === document.querySelector('input')"),
      "input focus during user handoff",
    );
    if (process.env.PI_BROWSER_TEST_SCREENSHOTS) {
      for (const theme of ["light", "dark"]) {
        nativeTheme.themeSource = theme;
        await evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(theme)}`);
        assert.equal(await evaluate("getComputedStyle(document.documentElement).colorScheme"), theme);
        await sleep(300);
        const image = await window.webContents.capturePage();
        await writeFile(
          join(process.env.PI_BROWSER_TEST_SCREENSHOTS, `pi-browser-${theme}.png`),
          image.toPNG(),
        );
      }
    }
    await clickButton(["Return to Agent", "交还给 Agent"]);
    assert.equal(JSON.parse((await finishTool(handoff)).output).control, "agent");
    assert.match((await run("browser_snapshot", { tabId: b })).output, /Fixture A/);
    await run("browser_close_tab", { tabId: b });
    assert.equal(await visibleTab(), a);
    await run("codemode", {code: 'await taskSpace("Scripted navigation")'});
    await enterSpace("Scripted navigation");
    const scripted = await run("codemode", { code: `
      const task = await taskSpace("Scripted navigation");
      const page = task.page("p1");
      await page.goto(${JSON.stringify(origin + "/a")});
      await page.waitForSelector("input[name=name]");
      await page.focus("input[name=name]");
      await page.keyboard.insertText("Script input");
      await page.press("input[name=name]", "Enter");
      await page.waitForFunction(expected => document.title === expected, "Fixture A");
      text(await page.evaluate(arg => arg + document.title, "page:"));
      text((await page.fetch(${JSON.stringify(origin + "/form")})).status);
      text(await page.title());
      text(await page.snapshot());
      const chooseRef = /button "Choose files" \\[(@\\d+)\\]/.exec(await page.snapshot())?.[1];
      const chooserPromise = page.waitForFileChooser({timeout: 5000});
      await page.click(chooseRef);
      const chooser = await chooserPromise;
      if (!chooser.isMultiple()) throw new Error("Expected multiple file chooser");
      await chooser.setFiles([]);
      const downloadPromise = page.waitForEvent("download");
      await page.click("loc=css:a[download]");
      const download = await downloadPromise;
      if (await download.failure() !== null) throw new Error("Download failed");
      text(download.suggestedFilename());
      await download.delete();
      const popupPromise = page.waitForEvent("popup");
      await page.click("loc=css:a[target=_blank]");
      const popup = await popupPromise;
      text(await popup.title());
      await popup.close();
      await task.handOff();
      const recovered = await takeOverTaskSpace(task.spaceId);
      await recovered.finish({ keep: ["p1"] });
      const owned = (await listTaskSpaces()).find(s => s.spaceId === task.spaceId);
      text(owned.ownership);
      const claimed = await claimTaskSpace(task.spaceId);
      const [kept] = await claimed.tabs();
      const adopted = await claimed.adopt(kept.page);
      let expired = false;
      try { await page.title(); } catch { expired = true; }
      if (!expired) throw new Error("Old page handle survived finish and claim");
      if (adopted.label === page.label) throw new Error("Old label was reused");
      text(await adopted.title());
      await claimed.finish({ keep: [] });
    ` });
    assert.match(scripted.output, /Fixture A/);
    assert.match(scripted.output, /user/);
    assert.match(scripted.output, /result.txt/);
    assert.match(scripted.output, /Fixture B/);
    assert.match(scripted.output, /Submitted: Script input/);
    await run("codemode", {code: 'await taskSpace("Page method inventory", {profileId: (await profiles())[0].id})'});
    await enterSpace("Page method inventory");
    const methods = await run("codemode", {code: `
      if (!help("page.goto").includes("page.goto(url")) throw new Error("Missing navigation help");
      const task = await taskSpace("Page method inventory");
      const page = task.page("p1");
      const methods = object => Object.keys(object).filter(key => typeof object[key] === "function");
      const all = [...methods(page), ...methods(page.mouse).map(key => "mouse." + key), ...methods(page.keyboard).map(key => "keyboard." + key)];
      text(all.sort().join(","));
      if (methods(task).length !== 11) throw new Error("Expected all 11 TaskSpace methods");
      await page.goto(${JSON.stringify(origin + "/a")});
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForURL("**/a");
      await page.waitForLoadState("load");
      await page.waitForTimeout(1);
      if (!(await page.info()).w) throw new Error("Missing viewport");
      const pages = await task.pages();
      if (await pages[0].url() !== await page.url()) throw new Error("pages() did not return a handle");
      await page.mouse.move(2, 2);
      await page.mouse.down();
      await page.mouse.up();
      await page.mouse.wheel(0, 5);
      await page.mouse.click(2, 2);
      await page.focus("loc=css:input[name=name]");
      await page.keyboard.down("Shift");
      await page.keyboard.up("Shift");
      await page.keyboard.type("Test");
      await page.keyboard.press("Backspace");
      await page.fill("loc=css:input[name=name]", "Verified");
      await page.hover("loc=css:input[name=name]");
      await page.dblclick("loc=css:input[name=name]");
      await page.selectOption("loc=css:select", {label: "Slow"});
      if (await page.evaluate(() => document.querySelector("select").value) !== "slow") throw new Error("Selection failed");
      await page.setInputFiles("loc=css:input[type=file]", ${JSON.stringify(join(root,"config.json"))});
      if (await page.evaluate(() => document.querySelector("input[type=file]").files.length) !== 1) throw new Error("Upload failed");
      await page.dragAndDrop("loc=css:h1", "loc=css:output");
      const alertRef = /button "Show dialog" \\[(@\\d+)\\]/.exec(await page.snapshot())[1];
      await page.click(alertRef);
      if (!(await page.acceptDialog())) throw new Error("Dialog was not accepted");
      if (await page.dismissDialog()) throw new Error("Unexpected dialog");

      const layout = await page.cdp("Page.getLayoutMetrics");
      if (!layout.cssLayoutViewport) throw new Error("Missing layout metrics");
      if (!(await task.cdp("Target.getTargets")).targetInfos.length) throw new Error("Missing targets");
      if (!Array.isArray(await page.events())) throw new Error("Missing page events");
      await page.screenshot({path: ${JSON.stringify(join(root, "capture.png"))}});
      await task.finish({keep: []});
    `});
    const expectedMethods = [
      "url", "title", "info", "snapshot", "screenshot", "goto", "reload", "waitForURL",
      "waitForEvent", "waitForSelector", "waitForLoadState", "waitForFunction", "waitForTimeout",
      "click", "dblclick", "hover", "dragAndDrop", "fill", "selectOption", "focus", "press",
      "setInputFiles", "waitForFileChooser", "close", "acceptDialog", "dismissDialog",
      "evaluate", "fetch", "cdp", "events", "mouse.click", "mouse.move", "mouse.down", "mouse.up",
      "mouse.wheel", "keyboard.down", "keyboard.up", "keyboard.press", "keyboard.type",
      "keyboard.insertText", "keyboard.paste",
    ];
    assert.ok(methods.output.includes(expectedMethods.sort().join(",")), methods.output);
    assert.equal((await readFile(join(root, "capture.png"))).subarray(1, 4).toString(), "PNG");
    const visibleResult = await run("codemode", {code: `
      const task = await taskSpace("Visible result");
      const page = task.page("p1");
      await page.goto(${JSON.stringify(origin + "/b")});
      text(task.spaceId);
      await task.finish({keep:["p1"]});
    `});
    await enterSpace("Visible result");
    const retained = await visibleTab();
    await enterSpace("新标签页");
    assert.notEqual(await visibleTab(), retained);
    assert.equal(await evaluate(`Boolean(document.querySelector('[data-browser-session-source]'))`), false);
    await evaluate(`document.querySelector('button[aria-label="关闭浏览器工作区"]').click()`);
    await evaluate(`document.querySelector('[data-app-action-sidebar-thread-selected="true"]').click()`);
    await openSessionBrowser("浏览器");
    assert.ok(await chatWidth(), "the browser launcher also preserves the conversation in Chinese");
    await until(() => evaluate(`document.querySelector('[data-app-shell-tab-panel-controller="right"]:not([hidden]) webview')?.src === 'about:blank'`), "default user page");
    const personal = await run("codemode", {code:'text((await listTaskSpaces()).filter(s => s.name === "默认空间").map(s => s.ownership))'});
    assert.match(personal.output, /user/);
    await enterSpace("Visible result");
    assert.equal(await visibleTab(), retained);
    const newManagedTab = await clickToRegisterBrowser(workspaceAddButton("添加标签页"), retained);
    assert.deepEqual(await workspaceTabs(), [retained, newManagedTab]);
    const { tabs: managedTabs } = JSON.parse((await run("browser_list_tabs", { browserId: visibleResult.output.trim() })).output);
    assert.deepEqual(managedTabs.map(({ tabId, visible }) => [tabId, visible]), [[retained, false], [newManagedTab, true]]);
    const unprivileged = await connect(window.webContents.getURL());
    try {
      await unprivileged.request("system.initialize", { token });
      const ordinary = await unprivileged.request("chat.send", {
        threadId: thread.id,
        text: "List available tools",
        model: fixtureModel,
      });
      assert.ok("result" in ordinary, JSON.stringify(ordinary));
      await unprivileged.waitFrame(({ method }) => method === "chat.finished");
      const request = provider.requests.findLast(({ text }) => text === "List available tools");
      assert.deepEqual(browserToolNames(request), []);
      const codemode = request.tools.find(({ function: tool }) => tool.name === "codemode");
      assert.ok(codemode);
      assert.doesNotMatch(codemode.function.description, /taskSpace|browser_dispatch/);
    } finally {
      await unprivileged.close();
    }
    console.log(
      "Browser automation: codemode-driven browser tools, iframe form submission, foreground switching, screenshots and user handoff passed.",
    );
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await peer?.close();
    await provider.close();
    site.closeAllConnections();
    await new Promise((resolve) => site.close(resolve));
    app.once("will-quit", () => {
      rmSync(root, { recursive: true, force: true });
      if (process.exitCode) app.exit(process.exitCode);
    });
    app.quit();
  }
}

void verify();
