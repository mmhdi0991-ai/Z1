// ZYRXAI OpenAI vision and opt-in photo-edit handler for Cloudflare Workers.
// Import only inside the existing authenticated chat route. The parent Worker owns CORS.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 4;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const EDITABLE_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function extractOutputText(payload) {
  if (typeof payload.output_text === "string" && payload.output_text.trim()) return payload.output_text.trim();
  const chunks = [];
  for (const item of payload.output || []) {
    for (const part of item.content || []) {
      if (part.type === "output_text" && part.text) chunks.push(part.text);
    }
  }
  return chunks.join("\n").trim();
}

function extractGeneratedImage(payload) {
  for (const item of payload.output || []) {
    if (item.type === "image_generation_call" && typeof item.result === "string" && item.result) return item.result;
  }
  return "";
}

function collectImages(body) {
  return (Array.isArray(body?.attachments) ? body.attachments : [])
    .filter(item => item && item.type === "image" && typeof item.data === "string");
}

function validateImages(images, editing) {
  if (!images.length) return "Please attach an image so I can help.";
  if (images.length > (editing ? 1 : MAX_IMAGES)) {
    return editing ? "For a photo edit, please attach one source image at a time." : "Please send no more than 4 images at once.";
  }
  for (const image of images) {
    const mime = String(image.mime || "image/jpeg").toLowerCase();
    if (!(editing ? EDITABLE_IMAGE_TYPES : ALLOWED_IMAGE_TYPES).has(mime)) {
      return editing ? "Photo editing supports JPG, PNG, and WEBP images." : "Unsupported image format. Please use JPG, PNG, WEBP, or GIF.";
    }
    if (image.data.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 16) return "Each image must be 5 MB or smaller after upload.";
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image.data)) return "The attached image data is invalid. Please attach it again.";
  }
  return "";
}

async function callOpenAI(body, env, images, editing) {
  const model = editing ? env.IMAGE_EDIT_MODEL : env.VISION_MODEL;
  if (!model) return json({ reply: editing ? "Photo editing is not configured." : "Image analysis is not configured." }, 503);

  const content = [{
    type: "input_text",
    text: String(body.message || (editing
      ? "Edit this photo with a polished, natural result while preserving the original subject."
      : "Describe this image and help me understand its contents.")).slice(0, 8000)
  }];
  for (const image of images) {
    const mime = String(image.mime || "image/jpeg").toLowerCase();
    content.push({ type: "input_image", image_url: `data:${mime};base64,${image.data}`, detail: "high" });
  }

  const request = {
    model,
    input: [{ role: "user", content }],
    max_output_tokens: editing ? 1200 : 1600
  };
  if (editing) request.tools = [{ type: "image_generation" }];

  let response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { authorization: `Bearer ${env.OPENAI_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify(request)
    });
  } catch {
    return json({ reply: "The image service could not be reached. Please try again." }, 502);
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = response.status === 401 || response.status === 403
      ? "The OpenAI API key or project permissions need to be checked."
      : response.status === 429
        ? "The OpenAI API quota or rate limit has been reached. Check API billing and limits."
        : "The image service is temporarily unavailable. Please try again shortly.";
    return json({ reply: message }, 502);
  }

  if (editing) {
    const image = extractGeneratedImage(result);
    if (!image) return json({ reply: extractOutputText(result) || "The editor did not return an image. Please try again." }, 502);
    return json({ reply: "Your edited photo is ready.", image, imageMime: "image/png" });
  }
  const reply = extractOutputText(result);
  return reply ? json({ reply }) : json({ reply: "I couldn't read a result from the image analysis service. Please try again." }, 502);
}

/**
 * Input: { message, tool?, attachments:[{type:"image", mime, data}] }
 * Photo editing requires both tool:"image_edit" and IMAGE_EDIT_ENABLED="true".
 * This helper deliberately does not set CORS headers; the authenticated parent Worker owns that policy.
 */
export async function handleVisionMessage(body, env) {
  if (!env?.OPENAI_API_KEY) return json({ reply: "Image tools are not configured. Add OPENAI_API_KEY as a Worker Secret." }, 503);

  const editing = body?.tool === "image_edit";
  if (editing && env.IMAGE_EDIT_ENABLED !== "true") {
    return json({ reply: "Photo editing is disabled for this Worker." }, 403);
  }
  const images = collectImages(body);
  const validationError = validateImages(images, editing);
  if (validationError) return json({ reply: validationError }, 400);
  return callOpenAI(body, env, images, editing);
}
