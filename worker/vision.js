// ZYRXAI vision handler for Cloudflare Workers.
// Integrate this helper into the existing /api/chat route AFTER its normal auth checks.
// Required secret: OPENAI_API_KEY (Worker secret). Optional: VISION_MODEL.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" }
  });
}

function extractOutputText(payload) {
  if (typeof payload.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text.trim();
  }
  const chunks = [];
  for (const item of payload.output || []) {
    for (const part of item.content || []) {
      if (part.type === "output_text" && part.text) chunks.push(part.text);
    }
  }
  return chunks.join("\n").trim();
}

/**
 * body format matches ZYRXAI's existing attachment shape:
 * { message: "What is in this picture?", attachments: [{type:"image", mime:"image/jpeg", data:"BASE64"}] }
 * Returns the same { reply } shape used by the current chat frontend.
 */
export async function handleVisionMessage(body, env) {
  if (!env?.OPENAI_API_KEY) {
    return json({ reply: "Image analysis is not configured yet. Add the OPENAI_API_KEY Worker secret." }, 503);
  }

  const images = (Array.isArray(body?.attachments) ? body.attachments : [])
    .filter(item => item && item.type === "image" && typeof item.data === "string");

  if (!images.length) {
    return json({ reply: "Please attach an image so I can analyze it." }, 400);
  }
  if (images.length > 4) {
    return json({ reply: "Please send no more than 4 images at once." }, 400);
  }

  const content = [{
    type: "input_text",
    text: String(body.message || "Describe this image and help me understand its contents.").slice(0, 8000)
  }];

  for (const image of images) {
    const mime = String(image.mime || "image/jpeg").toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.has(mime)) {
      return json({ reply: "Unsupported image format. Please use JPG, PNG, WEBP, or GIF." }, 415);
    }
    // Base64 is approximately 4/3 the decoded byte count.
    if (image.data.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 16) {
      return json({ reply: "Each image must be 5 MB or smaller after upload." }, 413);
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image.data)) {
      return json({ reply: "The attached image data is invalid. Please attach it again." }, 400);
    }
    content.push({
      type: "input_image",
      image_url: `data:${mime};base64,${image.data}`,
      detail: "auto"
    });
  }

  let response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "authorization": `Bearer ${env.OPENAI_API_KEY}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: env.VISION_MODEL || "gpt-4.1-mini",
        input: [{
          role: "user",
          content
        }],
        max_output_tokens: 1200
      })
    });
  } catch {
    return json({ reply: "The image analysis service could not be reached. Please try again." }, 502);
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    // Do not expose provider response bodies or secrets to the client.
    return json({
      reply: response.status === 401 || response.status === 403
        ? "The image analysis service credentials need to be checked."
        : "Image analysis is temporarily unavailable. Please try again shortly."
    }, 502);
  }

  const reply = extractOutputText(result);
  if (!reply) {
    return json({ reply: "I couldn't read a result from the image analysis service. Please try again." }, 502);
  }
  return json({ reply });
}
