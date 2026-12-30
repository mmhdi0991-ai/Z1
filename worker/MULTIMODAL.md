# ZYRXAI multimodal media integration

This change adds an isolated Cloudflare Worker helper for audio understanding and timestamped video-frame analysis. It does not replace the existing Worker or change the live deployment.

## Worker configuration

Add these as Worker settings:

- Secret: `OPENAI_API_KEY` — provider key stored only as a Cloudflare Secret.
- Variable: `MEDIA_MODEL` — a model enabled for audio and image inputs in the API project.

Do not place provider keys in frontend code, GitHub, or public environment variables.

## Route integration

Import the helper in the existing Worker entry point:

```js
import { handleMediaMessage } from "./media.js";
```

Inside the existing `/chat` POST route, only after authentication, body-size checks, and user quota/rate-limit checks, route media requests before the ordinary text-only provider call:

```js
const attachments = Array.isArray(body.attachments) ? body.attachments : [];
const hasAudioOrVideo = attachments.some(item =>
  item && (item.type === "audio" || item.type === "video")
);

if (hasAudioOrVideo) {
  return handleMediaMessage(body, env);
}
```

Keep the existing CORS/preflight handling, authentication, rate limiting, billing controls, and other routes intact. The helper deliberately does not set CORS headers.

## Request format

The helper accepts the existing chat envelope with media attachments:

- Audio: `{ type: "audio", mime: "audio/mpeg" | "audio/wav", data: "<base64>" }`
- Video: `{ type: "video", frames: [{ mime: "image/jpeg", data: "<base64>", timestamp: 1.2 }] }`
- Optional still images: `{ type: "image", mime, data }`

The browser must extract a small set of representative video frames (1–12) and include their timestamps. This is sampled video understanding, not continuous live video. The current helper accepts one audio file and one video at a time; audio is limited to 10 MB and each image/frame to 5 MB.

## Frontend work still required

The current frontend must add:
1. An audio/video file picker and clear upload progress.
2. Client-side video frame sampling with a visible frame-count limit.
3. Attachment serialization matching the request format above.
4. Friendly validation and retry states, with no silent uploads.
5. Consent and a clear notice explaining that selected media is sent to the server for analysis.

Do not capture microphone/camera in the background. Request permission only after a clear user action.

## Privacy and safety

The helper instructs the model not to reveal or infer passwords, PINs, authentication codes, or credentials from video, reflections, audio, or obscured screens. Do not add a credential-extraction feature. Avoid logging media payloads; use short retention and provide a deletion path if media is persisted elsewhere.

## Verification

Run the worker tests with Node.js:

```sh
node --test worker/media.test.mjs worker/vision.test.mjs
```

This GitHub branch is not the deployed Cloudflare Worker. A maintainer must integrate the route, configure the Cloudflare settings, implement the frontend picker/frame sampler, run tests, and deploy a Worker version before the feature is live.
