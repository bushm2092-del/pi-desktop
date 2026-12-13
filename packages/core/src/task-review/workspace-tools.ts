import { constants } from "node:fs";
import { execFile } from "node:child_process";
import { open, readFile, realpath, stat } from "node:fs/promises";
import { relative, sep } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { listProjectFiles, projectPath, searchProjectFiles } from "../projects/project-files.js";
import { reviewTool } from "./tools.js";

const execute = promisify(execFile);
const path = z.string().min(1).max(4096);
const query = z.string().min(1).max(256);
const visible = (name: string) =>
  !name.split(sep).some((p) => p.startsWith(".") || /\.(pem|key|p12)$/i.test(p));

export async function readEvidence(root: string, name: string, offset = 0, limit = 16000) {
  const file = await projectPath(root, name);
  if (!visible(relative(root, file))) throw new Error("Private file");
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await handle.stat();
    if (!stat.isFile()) throw new Error("Not a regular file");
    const buffer = Buffer.alloc(limit);
    const { bytesRead } = await handle.read(buffer, 0, limit, offset);
    if (buffer.subarray(0, bytesRead).includes(0)) throw new Error("Binary file");
    return {
      text: buffer.toString("utf8", 0, bytesRead),
      next: offset + bytesRead < stat.size ? offset + bytesRead : undefined,
    };
  } finally {
    await handle.close();
  }
}

export async function workspaceTools(cwd: string, trusted: boolean, request: string) {
  const root = await realpath(cwd);
  const tools = [
    reviewTool(
      "read",
      "Read a workspace text file. offset and next are byte offsets.",
      z.strictObject({ path, offset: z.number().int().nonnegative().optional() }),
      async (args) => JSON.stringify(await readEvidence(root, args.path, args.offset)),
    ),
    reviewTool(
      "ls",
      "List a workspace directory.",
      z.strictObject({ path: path.optional() }),
      async (args) => {
        const folder = await projectPath(root, args.path ?? ".");
        if (!visible(relative(root, folder))) throw new Error("Private directory");
        return (await listProjectFiles(root, folder))
          .filter((e) => visible(e.name))
          .slice(0, 300)
          .map((e) => e.name + (e.directory ? "/" : ""))
          .join("\n");
      },
    ),
    reviewTool("find", "Find workspace paths containing query.", z.strictObject({ query }), async (args) => {
      const { entries, limited } = await searchProjectFiles(root, args.query);
      return JSON.stringify({ paths: entries.map((e) => e.relativePath).filter(visible), limited });
    }),
    reviewTool(
      "grep",
      "Search for literal text in workspace source files, optionally under a directory or file. Bounded search.",
      z.strictObject({ query, path: path.optional() }),
      async (args, signal) => {
        const pending = [await projectPath(root, args.path ?? ".")];
        const hits: string[] = [];
        let count = 0;
        while (pending.length && count++ < 1500 && hits.length < 60) {
          signal.throwIfAborted();
          const file = pending.pop()!;
          const name = relative(root, file);
          if (!visible(name)) continue;
          const info = await stat(file).catch(() => null);
          if (info?.isDirectory()) {
            const children = await listProjectFiles(root, file);
            pending.push(
              ...children
                .filter((e) => !["node_modules", "dist", "build", "coverage"].includes(e.name))
                .map((e) => e.path),
            );
          } else if (info?.isFile() && info.size < 512000) {
            const data = await readFile(file, "utf8").catch(() => "");
            if (!data.includes("\0"))
              for (const [i, line] of data.split("\n").entries()) {
                if (line.includes(args.query)) hits.push(name + ":" + (i + 1) + " " + line.slice(0, 240));
                if (hits.length >= 60) break;
              }
          }
        }
        return JSON.stringify({ hits, limited: pending.length > 0 || hits.length >= 60 });
      },
    ),
  ];
  if (trusted) {
    tools.push(
      reviewTool(
        "git_diff",
        "Inspect unstaged or staged changes in the task project.",
        z.strictObject({ staged: z.boolean().optional() }),
        async (args, signal) => {
          const { stdout } = await execute(
            "git",
            [
              "--no-pager",
              "diff",
              "--no-ext-diff",
              "--no-textconv",
              ...(args.staged ? ["--cached"] : []),
              "--",
              ".",
              ":(exclude,glob)**/.*",
              ":(exclude,glob)**/.*/**",
              ":(exclude,glob)**/*.pem",
              ":(exclude,glob)**/*.key",
            ],
            { cwd: root, signal, timeout: 10000 },
          );
          return stdout.length > 24000 ? stdout.slice(0, 24000) + "\n[truncated]" : stdout;
        },
      ),
    );
    // Package scripts execute project code. Only expose checks explicitly requested in a trusted project.
    const clauses = request.split(/[;；\n]/).map((s) => s.trim());
    const checks = ["test", "typecheck", "build"].filter(
      (s) => clauses.includes("pnpm " + s) || clauses.includes("pnpm run " + s),
    );
    if (checks.length)
      tools.push(
        reviewTool(
          "run_check",
          "Run an explicitly requested project check.",
          z.strictObject({ script: z.enum(checks) }),
          async ({ script }, signal) => {
            const options = {
              cwd: root,
              signal,
              timeout: 60000,
              maxBuffer: 1024 * 1024,
              env: { ...process.env, CI: "true" },
            };
            try {
              const { stdout, stderr } = await execute("pnpm", ["run", script], options);
              return "Passed\n" + (stdout + stderr).slice(-12000);
            } catch (error) {
              signal.throwIfAborted();
              return "Check failed: " + String(error).slice(-12000);
            }
          },
        ),
      );
  }
  return tools;
}
