# ZYRXAI OpenAI vision and photo editing

This module adds OpenAI-powered image understanding and real photo editing to the existing Cloudflare Worker. It is an integration module, not a replacement for the Worker: keep the current authentication, CORS/preflight, rate limits, chat, voice, and other routes.

## Configure the Worker secret

In Cloudflare Dashboard → Workers & Pages → select `zyrxai` → Settings → Variables and Secrets → Add → **Secret**:

- Name: `OPENAI_API_KEY`
- Value: the API key created in the OpenAI Platform

Required non-secret model configuration (choose a model enabled for your API project):
- `VISION_MODEL` — required for image analysis.
- `IMAGE_EDIT_MODEL` — required for photo editing.
- `IMAGE_EDIT_ENABLED=true` — explicit opt-in before photo-edit requests are accepted. Editing is disabled by default.

The helper has no premium model default and will not select a model or incur provider usage until the corresponding setting is configured. The parent Worker remains responsible for authentication, CORS, and rate limiting.

Never put the key in `index.html`, GitHub, a public variable, or a client-side environment file. Cloudflare secrets are encrypted and available to the Worker through `env`. See [Cloudflare Secrets documentation](https://developers.cloudflare.com/workers/configuration/secrets/).

## Connect to the existing authenticated /chat handler

Import the helper in the existing Worker entry file:

```js
import { handleVisionMessage } from "./vision.js";
```

Inside the existing `/chat` POST handler, **after authentication and JSON parsing** and before the normal text-only provider call:

```js
const hasImageAttachments = Array.isArray(body.attachments) &&
  body.attachments.some(item => item && item.type === "image" && item.data);

if (hasImageAttachments) {
  return handleVisionMessage(body, env);
}
```

Do not remove or bypass existing authentication, CORS/preflight, user limits, or other Worker features.

## Behavior and frontend response

The existing ZYRXAI frontend posts `{ message, attachments, history }` to `/chat` and already renders `{ reply, image, imageMime }`.

- Image questions and descriptions: OpenAI vision returns `{ reply }`.
- Photo-edit instructions with one attached photo: OpenAI image generation tool edits the supplied image and returns `{ reply, image, imageMime: "image/png" }`.
- Editing accepts one JPG/PNG/WEBP image, up to 5 MB.
- Analysis accepts up to four JPG/PNG/WEBP/GIF images, each up to 5 MB.

The frontend should send `tool: "image_edit"` for its image-edit flow. The helper also recognizes common edit verbs in English and Persian. The current UI timeout must allow longer image-edit responses.

## Deployment

The Worker source and deployment credentials are not stored in this GitHub repository. After merging this change, apply the integration snippet to the deployed Worker source, add the secret in Cloudflare, and deploy a new Worker version. This GitHub change alone does not deploy or alter the live Worker.
