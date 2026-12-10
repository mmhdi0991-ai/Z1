# ZYRXAI (Z1)

ZYRXAI is a mobile-first web application delivered as a Progressive Web App (PWA). The current repository contains a large single-page frontend, install icons, a web app manifest, a service worker, a driver-awareness demo module, and a separate vision integration helper for the Cloudflare Worker.

## Project structure

- `index.html` — primary application interface and client-side application logic.
- `manifest.webmanifest` — PWA name, display settings, theme, and install icons.
- `sw.js` — service-worker lifecycle and request handling.
- `driver-awareness.js` — optional camera-based driver-awareness demonstration. It is experimental and must only be tested while safely parked.
- `worker/vision.js` — image-understanding helper intended to be integrated into the existing Cloudflare Worker.
- `worker/README.md` — integration notes and required server-side configuration.

## Local development

The frontend is a static web application. Serve the repository root with any local static HTTP server and open the resulting local URL. Camera access and other browser APIs generally require HTTPS or localhost.

The vision helper is not a standalone backend. Follow [worker/README.md](worker/README.md) to integrate it into the existing Cloudflare Worker without replacing authentication, CORS, rate limiting, or existing routes.

## Security and production checklist

Before a public launch:

- Keep all provider API keys in server-side secret storage. Never place secrets in frontend files or commit them to Git.
- Authenticate and rate-limit every paid API route on the server.
- Validate request sizes, content types, and user permissions on the server.
- Review privacy notices and obtain clear consent before camera, microphone, or image processing.
- Test PWA installation, mobile browser behavior, accessibility, and network failure handling.
- Run a production security review of the Worker and its deployment configuration.

## Driver-awareness safety

The driver-awareness module is an experimental demonstration, not a certified driver-monitoring or safety system. It can miss events or produce false alerts. It must not be relied on to determine whether someone is safe to drive. Test only while parked and never interact with the phone while driving.

## Current limitations

The frontend is primarily maintained in a single large HTML file, and this repository does not currently include an automated test suite or documented release pipeline. A production-readiness effort should prioritize modularization, repeatable tests, observability, accessibility, and security review before claiming global-market readiness.
