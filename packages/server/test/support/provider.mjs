import { once } from "node:events";
import { createServer } from "node:http";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const fixtureModel = { provider: "pi-test-provider", id: "fixture-chat" };

export async function startProvider(agentDir, selectTool, usage, reply) {
  const requests = [];
  const { promise: writeArgumentsReady, resolve: finishWriteArguments } = Promise.withResolvers();
  const endpoint = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    const prompt = body.messages.findLast(({ role }) => role === "user")?.content;
    const text = typeof prompt === "string" ? prompt : prompt?.map(({ text }) => text).join("");
    const images = Array.isArray(prompt)
      ? prompt.flatMap((part) => (part.type === "image_url" ? [part.image_url.url] : []))
      : [];
    requests.push({
      path: request.url,
      model: body.model,
      text,
      images,
      messages: body.messages,
      tools: body.tools,
    });

    if (text === "reject this request") {
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: { message: "Test provider rejected the request" } }));
      return;
    }

    response.writeHead(200, { "Content-Type": "text/event-stream" });
    const chunk = (delta, finishReason = null) => {
      response.write(
        `data: ${JSON.stringify({
          id: "reply-" + requests.length,
          object: "chat.completion.chunk",
          created: 42,
          model: body.model,
          choices: [{ index: 0, delta, finish_reason: finishReason }],
          usage: finishReason === "stop" ? usage : undefined,
        })}\n\n`,
      );
    };

    if (text === "Write a streaming fixture" && body.messages.at(-1)?.role === "user") {
      chunk({
        role: "assistant",
        tool_calls: [
          {
            index: 0,
            id: "streaming-write",
            type: "function",
            function: { name: "write", arguments: '{"path":"streaming-preview.txt","content":"first line' },
          },
        ],
      });
      await writeArgumentsReady;
      chunk({ tool_calls: [{ index: 0, function: { arguments: '\\nsecond line"}' } }] });
      chunk({}, "tool_calls");
      response.end("data: [DONE]\n\n");
      return;
    }

    const tool =
      selectTool?.(text, body) ??
      (text === "Read the fixture file" || text === "Think and read the fixture file"
        ? { id: "read-fixture", name: "read", args: { path: "tool-fixture.txt" } }
        : text === "Run a slow fixture tool"
          ? { id: "slow-fixture-tool", name: "bash", args: { command: "sleep 5" } }
          : text === "Run a failing fixture tool"
            ? { id: "failing-fixture-tool", name: "bash", args: { command: "printf fixture; exit 7" } }
            : undefined);
    if (tool && (body.messages.at(-1)?.role === "user" || tool.afterTool)) {
      if (text === "Think and read the fixture file") {
        chunk({ role: "assistant", reasoning_content: "Check which file was requested." });
        chunk({ content: "I will read the fixture. 📄" });
      }
      chunk({
        role: "assistant",
        tool_calls: [
          {
            index: 0,
            id: tool.id,
            type: "function",
            function: { name: tool.name, arguments: JSON.stringify(tool.args) },
          },
        ],
      });
      chunk({}, "tool_calls");
      response.end("data: [DONE]\n\n");
      return;
    }

    if (text === "keep streaming") {
      chunk({ role: "assistant", content: "你好😀\ufffd" });
      return;
    }

    if (text === "Think and read the fixture file") {
      chunk({ role: "assistant", reasoning_content: "Review the file result." });
      await new Promise((resolve) => setTimeout(resolve, 70));
    } else if (text === "keep thinking") {
      chunk({ role: "assistant", reasoning_content: "Check the available context." });
      return;
    } else if (text === "encrypted reasoning only") {
      chunk({
        role: "assistant",
        reasoning_details: [{ type: "reasoning.encrypted", data: "opaque-reasoning-fixture" }],
      });
      chunk({}, "stop");
      response.end("data: [DONE]\n\n");
      return;
    }

    const custom = await reply?.(text, body);
    if (custom !== undefined) {
      chunk({ role: "assistant", content: custom });
      chunk({}, "stop");
      response.end("data: [DONE]\n\n");
      return;
    }

    chunk({ role: "assistant", content: "Hello" });
    chunk({ content: ", Pi!" });
    chunk({}, "stop");
    response.end("data: [DONE]\n\n");
  });

  endpoint.listen(0, "127.0.0.1");
  await once(endpoint, "listening");
  const address = endpoint.address();
  await mkdir(agentDir, { recursive: true });
  await writeFile(
    join(agentDir, "models.json"),
    JSON.stringify({
      providers: {
        [fixtureModel.provider]: {
          baseUrl: `http://127.0.0.1:${address.port}/v1`,
          api: "openai-completions",
          apiKey: "local-fixture",
          models: [{ id: fixtureModel.id, name: "Integration test model", input: ["text", "image"] }],
        },
      },
    }),
  );
  await writeFile(
    join(agentDir, "settings.json"),
    JSON.stringify({
      defaultProvider: fixtureModel.provider,
      defaultModel: fixtureModel.id,
      retry: { enabled: false },
    }),
  );
  return {
    requests,
    finishWriteArguments,
    async close() {
      finishWriteArguments();
      endpoint.closeAllConnections();
      await new Promise((resolve) => endpoint.close(resolve));
    },
  };
}
