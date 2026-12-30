// ZYRXAI multimodal audio/video understanding helper for Cloudflare Workers.
// Call only after the parent Worker has authenticated the user and enforced quotas.
// Video is represented as timestamped still frames; this module does not claim live-video support.
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const MAX_FRAME_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_FRAMES = 12;
const AUDIO_TYPES = new Set(["audio/mpeg", "audio/wav"]);
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function isBase64(value) {
  return typeof value === "string" && value.length > 0 &&
    value.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(value);
}

function approxBytes(data) {
  return Math.floor(data.length * 3 / 4);
}

function collectMedia(body) {
  const attachments = Array.isArray(body?.attachments) ? body.attachments : [];
  const audio = attachments.filter(x => x?.type === "audio");
  const video = attachments.filter(x => x?.type === "video");
  const images = attachments.filter(x => x?.type === "image");
  return { audio, video, images };
}

function validate({ audio, video, images }) {
  if (audio.length + video.length + images.length === 0) return "Attach an audio recording, video, or image first.";
  if (audio.length > 1 || video.length > 1) return "Please attach one audio recording and one video at a time.";
  for (const item of audio) {
    const mime = String(item.mime || "").toLowerCase();
    if (!AUDIO_TYPES.has(mime)) return "Audio analysis currently supports MP3 and WAV files.";
    if (!isBase64(item.data) || approxBytes(item.data) > MAX_AUDIO_BYTES) return "The audio file is invalid or exceeds the 10 MB limit.";
  }
  for (const item of video) {
    if (!Array.isArray(item.frames) || item.frames.length < 1 || item.frames.length > MAX_VIDEO_FRAMES) {
      return "Video analysis requires 1–12 timestamped preview frames.";
    }
    for (const frame of item.frames) {
      const mime = String(frame.mime || "").toLowerCase();
      if (!IMAGE_TYPES.has(mime)) return "Video frames must be JPG, PNG, or WEBP images.";
      if (!isBase64(frame.data) || approxBytes(frame.data) > MAX_FRAME_BYTES) return "A video preview frame is invalid or exceeds 5 MB.";
    }
  }
  for (const item of images) {
    const mime = String(item.mime || "").toLowerCase();
    if (!IMAGE_TYPES.has(mime) || !isBase64(item.data) || approxBytes(item.data) > MAX_FRAME_BYTES) {
      return "An attached image is invalid or unsupported. Use JPG, PNG, or WEBP up to 5 MB.";
    }
  }
  if (audio.length + video.length + images.length > 14) return "Please reduce the number of attached media items.";
  return "";
}

function buildContent(body, media) {
  const content = [{
    type: "input_text",
    text: [
      String(body.message || "Analyze the attached media and summarize the important details.").slice(0, 6000),
      "For video, frames are provided with timestamps and may not show every moment. Clearly distinguish observations from uncertainty.",
      "Respect privacy: do not extract, guess, reconstruct, or report passwords, PINs, authentication codes, or other credentials, including from hand movements, reflections, audio, or obscured screens. If such information appears, say that you cannot help reveal it."
    ].join("\n\n")
  }];

  for (const item of media.audio) {
    content.push({
      type: "input_audio",
      audio_url: `data:${String(item.mime).toLowerCase()};base64,${item.data}`
    });
  }

  for (const item of media.video) {
    for (const frame of item.frames) {
      const stamp = Number.isFinite(Number(frame.timestamp)) ? Number(frame.timestamp) : null;
      content.push({
        type: "input_text",
        text: stamp === null ? "Video frame:" : `Video frame at ${Math.max(0, stamp).toFixed(2)} seconds:`
      });
      content.push({
        type: "input_image",
        image_url: `data:${String(frame.mime).toLowerCase()};base64,${frame.data}`,
        detail: "high"
      });
    }
  }

  for (const item of media.images) {
    content.push({
      type: "input_image",
      image_url: `data:${String(item.mime).toLowerCase()};base64,${item.data}`,
      detail: "high"
    });
  }
  return content;
}

function outputText(payload) {
  if (typeof payload.output_text === "string" && payload.output_text.trim()) return payload.output_text.trim();
  const parts = [];
  for (const item of payload.output || []) {
    for (const part of item.content || []) {
      if (part.type === "output_text" && part.text) parts.push(part.text);
    }
  }
  return parts.join("\n").trim();
}

export async function handleMediaMessage(body, env) {
  if (!env?.OPENAI_API_KEY) return json({ reply: "Media analysis is not configured on this service." }, 503);
  if (!env?.MEDIA_MODEL) return json({ reply: "The media analysis model has not been configured." }, 503);

  const media = collectMedia(body);
  const error = validate(media);
  if (error) return json({ reply: error }, 400);

  let response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.OPENAI_API_KEY}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: env.MEDIA_MODEL,
        input: [{ role: "user", content: buildContent(body, media) }],
        max_output_tokens: 1800,
        store: false
      })
    });
  } catch {
    return json({ reply: "The media analysis service could not be reached. Please try again." }, 502);
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = response.status === 401 || response.status === 403
      ? "The media provider key or project permissions need to be checked."
      : response.status === 429
        ? "The media analysis quota or rate limit has been reached."
        : "Media analysis is temporarily unavailable. Please try again shortly.";
    return json({ reply: message }, 502);
  }

  const reply = outputText(result);
  return reply ? json({ reply }) : json({ reply: "No analysis text was returned. Please try again." }, 502);
}
