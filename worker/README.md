# ZYRXAI Vision module

This module adds real image understanding to the existing Cloudflare Worker. It is intentionally an integration module, not a replacement for the existing worker: the current worker also handles authentication, chat, image generation, voice, and other routes.

## 1. Add the file
Keep `vision.js` alongside the existing Worker entry file, or adjust the import path.

## 2. Add the secret in Cloudflare
In Worker → Settings → Variables and Secrets, add:
- `OPENAI_API_KEY` as a **Secret**
- Optional `VISION_MODEL` as a regular variable (default: `gpt-4.1-mini`)

Never put the API key in `index.html`, GitHub, or a public variable.

## 3. Connect it to the existing /api/chat route
After the existing request authentication and JSON parsing, before the normal text-only model call, add:

```js
import { handleVisionMessage } from "./vision.js";

// Inside the existing /api/chat POST handler:
const hasImages = Array.isArray(body.attachments) &&
  body.attachments.some(item => item && item.type === "image" && item.data);

if (hasImages) {
  return handleVisionMessage(body, env);
}
```

Keep the existing authentication, CORS, rate limits, and other chat routes in place. Do not expose this helper through an unauthenticated route.

## Request format
The current ZYRXAI frontend already sends image attachments in this shape:
`{ message, attachments: [{ type: "image", name, mime, data }], history }`

The helper returns the existing frontend-compatible shape:
`{ reply: "..." }`

Supported formats: JPEG, PNG, WEBP, GIF. Maximum 4 images per request; 5 MB encoded-image limit per image. The model can describe images, read visible text, explain documents and charts, and answer questions about image contents. It can make mistakes, especially with tiny text or complex diagrams.
