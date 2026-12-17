import test from "node:test";
import assert from "node:assert/strict";
import { handleMediaMessage } from "./media.js";

const audio = { type: "audio", mime: "audio/mpeg", data: "aGVsbG8=" };
const frame = { mime: "image/jpeg", data: "aGVsbG8=", timestamp: 1.25 };
const read = async response => ({ status: response.status, headers: response.headers, body: await response.json() });

test("requires server-side credentials and a configured model", async () => {
  assert.equal((await read(await handleMediaMessage({ attachments: [audio] }, {}))).status, 503);
  assert.equal((await read(await handleMediaMessage({ attachments: [audio] }, { OPENAI_API_KEY: "test" }))).status, 503);
});

test("rejects malformed audio before making a provider request", async () => {
  const result = await read(await handleMediaMessage({ attachments: [{ ...audio, data: "not base64!" }] }, { OPENAI_API_KEY: "test", MEDIA_MODEL: "test-model" }));
  assert.equal(result.status, 400);
});

test("rejects unsupported audio formats", async () => {
  const result = await read(await handleMediaMessage({ attachments: [{ ...audio, mime: "audio/ogg" }] }, { OPENAI_API_KEY: "test", MEDIA_MODEL: "test-model" }));
  assert.equal(result.status, 400);
});

test("requires bounded timestamped video frames", async () => {
  const result = await read(await handleMediaMessage({ attachments: [{ type: "video", frames: [] }] }, { OPENAI_API_KEY: "test", MEDIA_MODEL: "test-model" }));
  assert.equal(result.status, 400);
});

test("sends audio and timestamped video frames through Responses API without storing the response", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let sent;
  globalThis.fetch = async (_url, options) => {
    sent = JSON.parse(options.body);
    return new Response(JSON.stringify({ output_text: "The clip contains a short spoken introduction." }), { status: 200 });
  };
  const result = await read(await handleMediaMessage({
    message: "Summarize this clip.",
    attachments: [audio, { type: "video", frames: [frame] }]
  }, { OPENAI_API_KEY: "test", MEDIA_MODEL: "configured-test-model" }));
  assert.equal(result.status, 200);
  assert.equal(result.body.reply, "The clip contains a short spoken introduction.");
  assert.equal(sent.model, "configured-test-model");
  assert.equal(sent.store, false);
  const content = sent.input[0].content;
  assert.ok(content.some(x => x.type === "input_audio"));
  assert.ok(content.some(x => x.type === "input_image"));
  assert.ok(content.some(x => x.type === "input_text" && x.text.includes("1.25 seconds")));
  assert.ok(content[0].text.includes("do not extract, guess, reconstruct"));
});
