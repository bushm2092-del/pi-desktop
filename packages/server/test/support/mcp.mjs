import { once } from "node:events";
import { createServer } from "node:http";
import { createInterface } from "node:readline";

function reply({ id, method, params }) {
  if (id === undefined) return;
  const response = { jsonrpc: "2.0", id };
  if (method === "initialize") {
    return {
      ...response,
      result: {
        protocolVersion: params.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: "fixture", version: "1.0" },
      },
    };
  }
  if (method === "tools/list") {
    return {
      ...response,
      result: {
        tools: [
          {
            name: "echo",
            description: "Echo a message.",
            inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
          },
        ],
      },
    };
  }
  if (method === "tools/call") {
    return {
      ...response,
      result: { content: [{ type: "text", text: `MCP fixture: ${params.arguments.text}` }] },
    };
  }
  return { ...response, error: { code: -32601, message: "Not found" } };
}

export async function startMcpHttp({ beforeInitialize } = {}) {
  const server = createServer(async (request, response) => {
    if (request.method !== "POST") {
      response.writeHead(405).end();
      return;
    }
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const requestBody = JSON.parse(Buffer.concat(chunks).toString());
    if (requestBody.method === "initialize") await beforeInitialize?.();
    const message = reply(requestBody);
    if (message) response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(message));
    else response.writeHead(202).end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    url: `http://127.0.0.1:${server.address().port}/mcp`,
    close() {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}

if (process.argv.includes("--stdio")) {
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) {
    const message = reply(JSON.parse(line));
    if (message) process.stdout.write(`${JSON.stringify(message)}\n`);
  }
}
