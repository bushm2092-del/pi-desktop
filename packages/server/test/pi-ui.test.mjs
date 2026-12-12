import assert from "node:assert/strict";
import { copyFile, readFile, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { connect } from "./support/peer.mjs";
import { fixtureModel, startProvider } from "./support/provider.mjs";

test("Pi UI hooks run the SDK's original TUI extensions", { timeout: 30000 }, async (t) => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "pi-ui-")));
  const agent = join(root, "agent"),
    ext = join(agent, "extensions");
  process.env.PI_CODING_AGENT_DIR = agent;
  process.env.PI_CODING_AGENT_SESSION_DIR = join(root, "sessions");
  await mkdir(ext, { recursive: true });
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const name of ["custom-header", "custom-footer", "widget-placement", "modal-editor", "overlay-test"]) {
    await copyFile(
      new URL(
        "../../core/node_modules/@earendil-works/pi-coding-agent/examples/extensions/" + name + ".ts",
        import.meta.url,
      ),
      join(ext, name + ".ts"),
    );
  }
  const provider = await startProvider(agent);
  const pkg = join(root, "local-plugin");
  await mkdir(pkg);
  await writeFile(
    join(pkg, "package.json"),
    JSON.stringify({ name: "test-pi-plugin", pi: { extensions: ["./index.ts"] } }),
  );
  const settings = join(agent, "settings.json");
  await writeFile(settings, JSON.stringify({ ...JSON.parse(await readFile(settings, "utf8")), packages: [pkg] }));
  await writeFile(
    join(pkg, "index.ts"),
    `
 export default function(pi){
   pi.registerCommand("hooks",{handler:async(_,ctx)=>{
     const ui=ctx.ui;
     ui.setEditorComponent(undefined);
     ui.setWorkingVisible(false);
     ui.setWorkingIndicator({frames:["A","B"]});
     ui.setToolsExpanded(true);
     ui.setHiddenThinkingLabel("hidden");
     ui.setEditorText("draft");
     ui.pasteToEditor("!");
     ui.setWidget("custom",()=>({render:()=>[ui.getEditorText()],invalidate(){}}));
     const read=await ui.custom((tui,theme,keys,done)=>({
       render:()=>["Type"], invalidate(){},handleInput:data=>done(()=>data)
     }));
     if(read)ui.setTitle(read());
     ui.addAutocompleteProvider(provider=>({
       getSuggestions:async(lines,line,col)=>({prefix:"!",items:[{label:"Greeting",value:"hello"}]}),
       applyCompletion:(lines,line,col,item,prefix)=>({lines:[...lines.slice(0,line),item.value+prefix],cursorLine:line,cursorCol:item.value.length})
     }));
     ui.addAutocompleteProvider(provider=>({...provider,getSuggestions:async(...args)=>{
       const suggestions=await provider.getSuggestions(...args);
       suggestions.items[0].label+="!";
       return suggestions;
     }}));
     ui.onTerminalInput(data=>data==="x"?{data:"y"}:data==="z"?{consume:true}:undefined);
     ui.onTerminalInput(data=>data==="y"?{data:"Y"}:undefined);
   }});
 }`,
  );
  const { startServer } = await import("../dist/server.js");
  const token = "pi-ui";
  const server = await startServer({
    port: 0,
    databasePath: join(root, "db"),
    dev: { token, origin: "http://localhost:5173" },
  });
  let peer = await connect(server.url);
  t.after(async () => {
    await peer.close();
    await server.close();
    await provider.close();
  });
  async function call(method, params = {}) {
    const reply = await peer.request(method, params);
    assert.ok("result" in reply, JSON.stringify(reply.error));
    return reply.result;
  }
  await call("system.initialize", { token });
  const { id: threadId } = await call("threads.create", { projectId: null });
  const state = async () => (await call("extensions.state"))[0];
  const start = async (text) => {
    const offset = peer.frames.length;
    const { assistantMessage } = await call("chat.send", { threadId, text, model: fixtureModel });
    return () =>
      peer.waitFrame((f) => f.method === "chat.finished" && f.params.message.id === assistantMessage.id, offset);
  };
  const send = async (text) => await (await start(text))();
  const input = (id, data) => call("extensions.input", { threadId, id, data });
  await send("hello");
  const desktop = await state();
  assert.equal(desktop.editor, undefined);
  assert.ok(desktop.editorChoice);
  await call("extensions.editorMode", { threadId, id: desktop.editorChoice, terminal: true });
  const initial = await state();
  assert.ok(initial.header.length > 0);
  assert.deepEqual(initial.above, ["Above editor widget"]);
  assert.deepEqual(initial.below, ["Below editor widget"]);
  assert.ok(initial.editor.lines.length);
  assert.doesNotMatch(initial.editor.lines.join(""), /_pi:/);
  await input(initial.editor.id, "a");
  assert.equal((await state()).draft.text, "a");
  await input(initial.editor.id, "\x1b");
  await input(initial.editor.id, "i");
  await input(initial.editor.id, "b");
  assert.equal((await input(initial.editor.id, "\r")).submit, "ab");
  await send("/footer");
  assert.ok((await state()).footer.length);
  const finish = await start("/overlay-test");
  const screen = (await state()).screen;
  assert.ok(screen.overlay);
  assert.doesNotMatch(screen.lines.join(""), /\]8;;/);
  assert.match(screen.lines.join(""), /Search/);
  await input(screen.id, "z");
  assert.match((await state()).screen.lines.join(""), /z/);
  await input(screen.id, "\r");
  await finish();
  assert.equal((await state()).screen, undefined);
  assert.ok(peer.frames.some((f) => f.method === "extensions.notify" && f.params.message.includes("z")));
  const stopped = await start("/overlay-test");
  const abandoned = (await state()).screen;
  assert.ok(abandoned.overlay);
  await call("chat.stop", { threadId });
  await stopped();
  assert.equal((await state()).screen, undefined);
  await input(abandoned.id, "x");
  assert.equal((await state()).screen, undefined);
  await send("/builtin-header");
  assert.deepEqual((await state()).header, []);
  const complete = await start("/hooks");
  const hooks = await state();
  assert.deepEqual(hooks.screen.lines, ["Type"]);
  assert.equal(hooks.workingVisible, false);
  assert.equal(hooks.expanded, true);
  assert.equal(hooks.hiddenThinking, "hidden");
  assert.deepEqual(hooks.indicator.frames, ["A", "B"]);
  assert.equal(hooks.draft.text, "draft!");
  await call("extensions.draft", { threadId, text: "draft!", cursor: 6, ack: hooks.draft.id });
  await input(hooks.screen.id, "q");
  await complete();
  const active = await state();
  assert.equal(active.title, "q");
  assert.equal(active.editor, undefined);
  assert.equal(active.editorChoice, undefined);
  const key = (data) => call("extensions.key", { threadId, id: active.keyboard, data });
  assert.deepEqual(await key("x"), { data: "Y" });
  assert.deepEqual(await key("z"), { data: null });
  assert.deepEqual(await key("a"), { data: "a" });
  const result = await call("extensions.suggest", {
    threadId,
    id: active.completion,
    text: "one\n!",
    cursor: 5,
    force: false,
  });
  assert.equal(result.items[0].label, "Greeting!");
  const choose = () => call("extensions.applySuggestion", { threadId, id: result.id, index: 0 });
  assert.deepEqual(await choose(), { text: "one\nhello!", cursor: 9 });
  assert.equal(await choose(), null);
  const old = await call("extensions.suggest", { threadId, id: active.completion, text: "!", cursor: 1, force: true });
  await call("threads.reload", { threadId });
  assert.equal(await call("extensions.applySuggestion", { threadId, id: old.id, index: 0 }), null);
  await call("extensions.editorMode", { threadId, id: desktop.editorChoice, terminal: true });
  assert.ok((await state()).header.length);
  assert.deepEqual((await state()).footer, []);
  assert.deepEqual(await key("x"), { data: "x" });
  assert.equal((await state()).editor, undefined);
  await input(initial.editor.id, "x");
  assert.equal((await state()).draft, undefined);
});
