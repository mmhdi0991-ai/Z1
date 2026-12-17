# ZYRXAI standalone Cloudflare Worker

This is a replacement backend for the current ZYRXAI frontend API base URL:
\`https://zyrxai.mahdifx401.workers.dev/api\`

## Routes
- \`POST /api/auth/register\` and \`POST /api/auth/login\`
- \`POST /api/chat\` (Bearer token; OpenAI GPT-6.3 Astra primary via Responses API, Groq fallback for text chat)
- \`POST /api/transcribe\` (Groq Whisper)
- \`POST /api/settings\`
- \`POST /api/savephoto\` (returns 501 until a delivery/storage integration is configured)
- \`GET /api/health\`

## Required Cloudflare bindings
- D1 database binding named \`DB\`, initialized with \`schema.sql\`
- Workers AI binding named \`AI\` (for FLUX image generation)

## Required secrets
- \`OPENAI_API_KEY\`
- \`GROQ_API_KEY\`
- \`JWT_SECRET\` (random, at least 32 characters)

## Optional variables
- \`OPENAI_CHAT_MODEL\` (default: \`gpt-4.1-mini\`)
- \`GROQ_CHAT_MODEL\` (default: \`llama-3.3-70b-versatile\`)
- \`GROQ_WHISPER_MODEL\` (default: \`whisper-large-v3-turbo\`)
- \`OPENAI_TTS_MODEL\` (default: \`gpt-4o-mini-tts\`)
- \`FLUX_MODEL\` (default: \`@cf/black-forest-labs/flux-1-schnell\`)
- \`VISION_MODEL\` and \`IMAGE_EDIT_MODEL\` for the existing \`worker/vision.js\` helper
- \`IMAGE_EDIT_ENABLED=true\` to enable photo editing
- \`DEBUG=true\` only during private testing

## Important limitations
This is a clean replacement backend, not a migration of the old hidden Worker. Existing accounts/password hashes from the old Worker cannot be imported because its source and database schema were not present in this repository. Users will need to register again after deployment. Existing browser-side chat history remains in localStorage on the same browser.

The frontend API paths and login response shape were checked against the current \`index.html\`. The current \`savephoto\` behavior depends on an external delivery service and is intentionally reported as not configured rather than falsely claiming success. Some optional tools in the frontend (for example live web search, virtual try-on, and realtime voice) need separate integrations and are not implemented in this first backend version.

Do not delete or overwrite the live Worker until the D1 database, secrets, AI binding, and deployment have been configured and the health, registration, login, text chat, image generation/editing, image analysis, and transcription routes have been tested.
