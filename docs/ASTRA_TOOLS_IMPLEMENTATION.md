# ZyrxAI — GPT-6.3 Astra capability preparation

This branch prepares the Tools catalogue only. It intentionally does not change the production Worker, API routing, authentication, existing chat behavior, or current visual design.

## Capability groups prepared in the Tools UI

- **Video understanding and visible speech cues:** analyze video motion, event timing, speaker attribution when evidence is clear, and visible lip movement. This is not a promise of perfect standalone lip-reading or exact speech recovery.
- **Audio understanding:** reason over raw audio, speech, ambient sounds, and mechanical noises; distinguish observations from possible explanations.
- **Visual intelligence:** inspect images, screenshots, diagrams, and visual details.
- **Deep web research:** search current sources, compare evidence, and return citations.
- **Data analysis and code execution:** inspect files, calculate, and validate code using a controlled execution tool.
- **Multi-step agent workflows:** plan, call supported tools, check intermediate results, and report verified completion.
- **Computer interaction:** assist with screen-based workflows only after explicit user permission and with confirmation before consequential actions.
- **Long-running reasoning:** maintain a task plan across multiple tool calls and verify results.

## API implementation boundary

The current Worker is not changed by this preparation. The new cards are deliberately disabled and marked **Worker connection required** so the UI does not pretend that unsupported operations are already working.

When the Worker is upgraded, implement these as separate authenticated routes or Responses API workflows. Use the official GPT-6.3 Astra model and supported Responses API tools where applicable:
- Audio input directly to the model (not Whisper transcription as a substitute for sound understanding).
- Native video understanding via the `video_read` tool.
- `web_search`, `file_search`, code interpreter, hosted shell, computer use, image generation, function calling, and persistent reasoning where enabled for the model and account.
- Enforce file size/type limits, request timeouts, user consent, tool allowlists, and clear failure states.
- Do not claim exact lip-reading when the video does not provide sufficient visual evidence. Ask the model to timestamp uncertain segments and separate observed lip motion from inferred words.
- Vehicle-sound analysis must return possible causes and uncertainty, not a definitive mechanical diagnosis.

## Official references

- https://openai.com/index/introducing-gpt-6-3-astra/
- https://developers.openai.com/api/docs/models/gpt-6.3-astra
- https://developers.openai.com/api/docs/guides/tools-video-understanding
- https://developers.openai.com/api/docs/guides/tools-web-search

## Status

- Tools catalogue: prepared on this feature branch.
- New audio/video/agent backend routes: pending Worker upgrade.
- Production deployment: not performed.
