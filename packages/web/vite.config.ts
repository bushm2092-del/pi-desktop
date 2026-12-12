import { fileURLToPath } from "node:url";
import { lingui } from "@lingui/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { startupDocument, workspaceStartupMarkup } from "../platform/src/loading/index.js";

const appEntry = fileURLToPath(new URL("./index.html", import.meta.url));
let backendSocket: Promise<string | undefined> | undefined;

export default defineConfig({
  // The desktop app and standalone backend serve the same build.
  base: "./",
  server: { headers: { "Content-Security-Policy": "frame-ancestors 'none'" } },
  plugins: [
    lingui({ macroTransform: true, failOnCompileError: true, failOnMissing: true }),
    react(),
    tailwindcss(),
    {
      name: "pi-startup",
      transformIndexHtml: {
        order: "pre",
        handler(html, { filename }) {
          if (filename !== appEntry) return html;
          return html.replace('<div id="root"></div>', `${workspaceStartupMarkup}\n    <div id="root"></div>`);
        },
      },
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "startup.html", source: startupDocument() });
      },
    },
    {
      name: "pi-backend-dev",
      apply: "serve",
      configureServer({ httpServer }) {
        if (
          !httpServer ||
          !process.send ||
          !process.env.PI_DESKTOP_DEV_TOKEN ||
          process.env.PI_DESKTOP_DEV_SOCKET
        ) {
          return;
        }
        backendSocket = new Promise((resolve) => {
          process.once("message", (message) => {
            if (typeof message === "string") process.env.PI_DESKTOP_DEV_SOCKET = message;
            resolve(process.env.PI_DESKTOP_DEV_SOCKET);
          });
        });
        httpServer.once("listening", () => {
          const address = httpServer.address();
          if (address && typeof address === "object") process.send?.(address.port);
        });
      },
      async transformIndexHtml() {
        const token = process.env.PI_DESKTOP_DEV_TOKEN;
        const socket = process.env.PI_DESKTOP_DEV_SOCKET || (await backendSocket);
        if (!token || !socket) return [];
        return [
          { tag: "meta", attrs: { name: "pi-rpc-token", content: token }, injectTo: "head" },
          { tag: "meta", attrs: { name: "pi-rpc-url", content: socket }, injectTo: "head" },
        ];
      },
    },
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
