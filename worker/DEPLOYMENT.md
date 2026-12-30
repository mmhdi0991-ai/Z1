# ZYRXAI standalone Cloudflare Worker

Replacement backend for the current frontend API:
https://zyrxai.mahdifx401.workers.dev/api

## Routes
- POST /api/auth/register and /api/auth/login
- POST /api/chat — OpenAI GPT-6.3 Astra via Responses API; Groq text fallback
- POST /api/transcribe — Groq Whisper
- POST /api/settings
- POST /api/savephoto — returns 501 until a delivery/storage integration is configured
- GET /api/health

## Required Cloudflare bindings
- D1 database binding named DB, initialized with schema.sql

Optional image fallback:
- Workers AI binding named AI. This enables Cloudflare FLUX only if OpenAI image generation fails.

## Required secrets
- OPENAI_API_KEY
- GROQ_API_KEY
- JWT_SECRET (random, at least 32 characters)

## Optional variables
- OPENAI_CHAT_MODEL (default: gpt-6.3-astra)
- OPENAI_IMAGE_MODEL (default: gpt-image-2.6-sunburst)
- IMAGE_EDIT_ENABLED=true to enable photo editing
- GROQ_CHAT_MODEL (default: llama-3.3-70b-versatile)
- GROQ_WHISPER_MODEL (default: whisper-large-v3-turbo)
- OPENAI_TTS_MODEL (default: gpt-4o-mini-tts)
- FLUX_MODEL (default: @cf/black-forest-labs/flux-1-schnell; optional fallback)
- DEBUG=true only during private testing

## Important limitations
This is a clean replacement backend, not a migration of the old hidden Worker. Existing accounts/password hashes from the old Worker cannot be imported because its source and database schema were not present in this repository. Users will need to register again after deployment. Existing browser-side chat history remains in localStorage on the same browser.

The current savephoto behavior depends on an external delivery service and is intentionally reported as not configured rather than falsely claiming success. Some optional frontend tools (for example live web search, virtual try-on, and realtime voice) need separate integrations and are not implemented in this first backend version.

OpenAI image generation/editing may require API organization verification and model access. A model name in configuration does not guarantee that the API project has access.

Do not delete or overwrite the live Worker until D1, secrets, and bindings are configured and the health, registration, login, text chat, image generation/editing, image analysis, and transcription routes have been tested.
