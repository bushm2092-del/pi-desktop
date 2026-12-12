// Prepended inside the existing codemode sandbox. All I/O still goes through validated tools.
export const browserScriptApi = `
const dispatchBrowser = (operation, args) => tools.browser_dispatch({operation, args});
const readBrowserResult = async (name, args) => JSON.parse((await dispatchBrowser(name, args)).content[0].text);
const listTaskSpaces = () => readBrowserResult("browser_list_spaces", {});
async function resumeSpace(browserId, type) {
  await readBrowserResult("browser_space_control", {browserId, action: {type}});
  return taskSpace(browserId);
}
const claimTaskSpace = id => resumeSpace(id, "claim");
const takeOverTaskSpace = id => resumeSpace(id, "takeOver");
const profiles = async () => [{id: "pi-embedded-browser", name: "Pi Desktop", isDefault: true}];
async function taskSpace(key, options = {}) {
  const read = readBrowserResult;
  const space = await read("browser_task_space", { key, profileId: options.profileId });
  const control = (type, args = {}) => read("browser_space_control", { browserId: space.spaceId, action: { type, ...args } });
  const pages = new Map(space.pages.map(item => [item.label, item]));
  let ownership = space.ownership;
  function page(label) {
    const item = pages.get(label);
    if (!item) throw new Error("Unknown page: " + label);
    const {tabId, openedBy, targetId} = item;
    const call = (name, args = {}) => dispatchBrowser(name, { ...args, tabId, pageLabel: label });
    const isRef = selector => /^@\\d+$/.test(selector);
    const run = async (method, args = {}) => JSON.parse((await call("browser_page_operation", {
      operation: { ...args, method },
    })).content[0].text);
    return {
      url: () => run("url"),
      title: () => run("title"),
      info: () => run("info"),
      events: () => run("events"),
      cdp: (command, params, options) => run("cdp", {command, params, ...options}),
      evaluate: (expression, argument) => run("evaluate", { expression: String(expression), callback: typeof expression === "function", argument }),
      waitForFunction: (expression, argument, options) => run("waitForFunction", { expression: String(expression), callback: typeof expression === "function", argument, ...options }),
      fetch: (url, options = {}) => run("fetch", {url, options}),
      waitForEvent: async (event, options) => {
        const item = JSON.parse((await call("browser_wait_event", {event, ...options})).content[0].text);
        if (event === "popup") { pages.set(item.label, item); return page(item.label); }
        const download = async (action, destination) => JSON.parse((await call("browser_download", {id: item.id, action, destination})).content[0].text);
        return { page: () => page(label), url: () => item.url, suggestedFilename: () => item.filename,
          path: () => download("path"), failure: () => download("failure"), cancel: () => download("cancel"),
          delete: () => download("delete"), saveAs: path => download("saveAs", path) };
      },
      waitForFileChooser: async options => {
        const chooser = JSON.parse((await call("browser_wait_file_chooser", options)).content[0].text);
        return { isMultiple: () => chooser.multiple, setFiles: paths => call("browser_file_upload", {paths: Array.isArray(paths) ? paths : [paths]}) };
      },
      setInputFiles: (selector, paths) => run("setInputFiles", {selector, paths}),
      reload: options => run("reload", options),
      waitForURL: (pattern, options) => run("waitForURL", { pattern, ...options }),
      waitForSelector: (selector, options) => run("waitForSelector", { selector, ...options }),
      waitForLoadState: (state, options) => run("waitForLoadState", { state, ...options }),
      waitForTimeout: milliseconds => run("waitForTimeout", { milliseconds }),
      focus: (selector, options) => run("focus", { selector, ...options }),
      dblclick: (selector, options) => run("dblclick", { selector, ...options }),
      press: (selector, key, options) => run("press", { selector, key, ...options }),
      selectOption: (selector, values, options) => run("selectOption", { selector, values, ...options }),
      acceptDialog: async promptText => JSON.parse((await call("browser_handle_dialog", { accept: true, promptText })).content[0].text),
      dismissDialog: async () => JSON.parse((await call("browser_handle_dialog", { accept: false })).content[0].text),
      mouse: {
        click: (x, y, options) => call("browser_mouse_click_xy", { x, y, ...options }),
        move: (x, y, options) => run("mouse.move", { x, y, ...options }),
        down: options => run("mouse.down", options),
        up: options => run("mouse.up", options),
        wheel: (deltaX, deltaY) => call("browser_mouse_wheel", { deltaX, deltaY }),
      },
      keyboard: {
        down: key => run("keyboard.down", { key }),
        up: key => run("keyboard.up", { key }),
        press: (key, options) => run("keyboard.press", { key, ...options }),
        type: (text, options) => run("keyboard.type", { text, ...options }),
        paste: content => run("keyboard.paste", {content}),
        insertText: text => run("keyboard.insertText", { text }),
      },
      label, openedBy, targetId, spaceId: space.spaceId,
      goto: (url, options = {}) => call("browser_navigate", { url, ...options }),
      snapshot: async (options = {}) => (await call("browser_snapshot", options.scope === "subtree" ? {target: options.root} : {})).content.slice(1).map(b => b.text).join("\\n"),
      screenshot: options => run("screenshot", options),
      click: (selector, options) => isRef(selector) && !options ? call("browser_click", {target: selector}) : run("click", {selector, ...options}),
      hover: (selector, options) => isRef(selector) && !options ? call("browser_hover", {target: selector}) : run("hover", {selector, ...options}),
      dragAndDrop: (selector, destination, options) => run("dragAndDrop", {selector, destination, ...options}),
      fill: (selector, value, options) => run("fill", {selector, value, ...options}),
      close: async () => { await call("browser_close_tab"); pages.delete(label); },
    };
  }
  return {
    spaceId: space.spaceId, name: space.name, get ownership() { return ownership; }, page,
    userPage: () => {
      const item = [...pages.values()].find(item => item.tabId === space.userTabId);
      if (item) return page(item.label);
      return space.userTabId ? { tabId: space.userTabId } : undefined;
    },
    cdp: (command, params) => control("cdp", {command, params}),
    handOff: async () => { ownership = (await control("handOff")).ownership; },
    waitForControl: async options => { ownership = (await control("wait", options)).ownership; },
    finish: async ({keep}) => { const receipt = await control("finish", {keep}); ownership = receipt.ownership; pages.clear(); return receipt; },
    tabs: async () => (await control("tabs")).map(tab => ({ ...tab, page: tab.label ? page(tab.label) : { tabId: tab.tabId } })),
    adopt: async (tab, options = {}) => {
      const item = await control("adopt", { tabId: tab.tabId, ...options });
      pages.set(item.label, item);
      return page(item.label);
    },
    release: async label => { await control("release", {label}); pages.delete(label); },
    pages: async () => {
      const managed = (await read("browser_task_space", { key: space.spaceId })).pages;
      pages.clear();
      for (const item of managed) pages.set(item.label, item);
      return managed.map(item => page(item.label));
    },
    newPage: async () => {
      const item = await read("browser_new_page", { browserId: space.spaceId });
      pages.set(item.label, item);
      return page(item.label);
    },
  };
}
`;
