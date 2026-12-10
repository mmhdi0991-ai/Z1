import test from "node:test";
import assert from "node:assert/strict";
import { handleVisionMessage } from "./vision.js";

const image = { type: "image", mime: "image/png", data: "aGVsbG8=" };
const read = async response => ({ status: response.status, headers: response.headers, body: await response.json() });

test("requires a server-side API key", async () => {
  const result = await read(await handleVisionMessage({ attachments: [image] }, {}));
  assert.equal(result.status, 503);
});

test("rejects malformed image data before making a provider request", async () => {
  const result = await read(await handleVisionMessage({ attachments: [{ ...image, data: "not base64!" }] }, { OPENAI_API_KEY: "test", VISION_MODEL: "test-model" }));
  assert.equal(result.status, 400);
  assert.match(result.body.reply, /invalid/i);
});

test("does not add a wildcard CORS policy", async () => {
  const result = await read(await handleVisionMessage({ attachments: [] }, { OPENAI_API_KEY: "test" }));
  assert.equal(result.headers.get("access-control-allow-origin"), null);
});

test("photo editing is disabled unless explicitly enabled", async () => {
  const result = await read(await handleVisionMessage({ tool: "image_edit", attachments: [image] }, { OPENAI_API_KEY: "test", IMAGE_EDIT_MODEL: "test-model" }));
  assert.equal(result.status, 403);
});

test("uses the explicitly configured analysis model and returns text", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let sent;
  globalThis.fetch = async (_url, options) => {
    sent = JSON.parse(options.body);
    return new Response(JSON.stringify({ output_text: "A test description." }), { status: 200 });
  };
  const result = await read(await handleVisionMessage({ attachments: [image] }, { OPENAI_API_KEY: "test", VISION_MODEL: "configured-test-model" }));
  assert.equal(result.status, 200);
  assert.equal(result.body.reply, "A test description.");
  assert.equal(sent.model, "configured-test-model");
});
