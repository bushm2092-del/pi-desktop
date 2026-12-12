import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import type { WorkspacePreferences } from "@pi-desktop/protocol";
import express from "express";

export function createHttpServer(
  webRoot: string | undefined,
  token: string,
  acceptsHost: (host: string | undefined) => boolean,
  getPreferences: () => WorkspacePreferences,
) {
  const app = express();
  app.disable("x-powered-by");
  app.use((request, response, next) => {
    if (!acceptsHost(request.headers.host)) {
      response.sendStatus(403);
      return;
    }
    response.set("Content-Security-Policy", "frame-ancestors 'none'");
    next();
  });
  if (webRoot) {
    const html = readFileSync(join(webRoot, "index.html"), "utf8");
    app.get(["/", "/index.html"], (_request, response) => {
      const { locale, theme } = getPreferences();
      const page = html.replace(
        "<head>",
        `<head><meta name="pi-rpc-token" content="${token}"><meta name="pi-locale" content="${locale}"><meta name="pi-theme" content="${theme}">`,
      );
      response.set("Cache-Control", "no-store").type("html").send(page);
    });
    app.use(express.static(webRoot, { index: false }));
  }
  return createServer(app);
}
