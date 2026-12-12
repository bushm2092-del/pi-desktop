import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(new URL("../packages/server/package.json", import.meta.url));

// Build the server's workspace dependencies too: their runtime exports resolve to dist/.
function backendProjects() {
  const projects = [];
  const visited = new Set();
  function visit(name) {
    const root = new URL(`../packages/${name}/`, import.meta.url);
    const project = fileURLToPath(root);
    if (visited.has(name)) return;
    visited.add(name);
    const { dependencies } = require(fileURLToPath(new URL("package.json", root)));
    for (const [id, version] of Object.entries(dependencies ?? {})) {
      if (version.startsWith("workspace:")) visit(id.split("/").at(-1));
    }
    projects.push(project);
  }
  visit("server");
  return projects;
}

export function watchBackend(onChange) {
  const ts = require("typescript");
  const ready = Promise.withResolvers();
  let started = false;
  const host = ts.createSolutionBuilderWithWatchHost();
  let errors = 0;
  const report = host.reportDiagnostic;
  host.reportDiagnostic = (diagnostic) => {
    if (diagnostic.category === ts.DiagnosticCategory.Error) errors++;
    report(diagnostic);
  };
  host.onWatchStatusChange = ({ code }) => {
    // SolutionBuilder omits the optional errorCount. TS6193/6194 end a whole watch cycle.
    if (code !== 6193 && code !== 6194) return;
    if (errors) {
      console.error(`[server] 编译失败（${errors} 个错误），等待修复…`);
      errors = 0;
      return;
    }
    if (started) onChange();
    else {
      started = true;
      ready.resolve();
    }
  };
  console.log("[server] 正在编译并监听后端源码…");
  const builder = ts.createSolutionBuilderWithWatch(host, backendProjects(), {
    watch: true,
    incremental: true,
    noEmitOnError: true,
    force: true,
  });
  builder.build();
  return { ready: ready.promise, close: () => builder.close() };
}
