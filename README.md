# pinkority-sever

PINKORITY music API hosted on Vercel. This repository stores track metadata and API code only.

## Media storage

All hosted music media is served from the separate `pinkori-cdn` repository:

- PNG covers: `https://pinkori-cdn.vercel.app/picture/music/<filename>.png`
- MP3 audio: `https://pinkori-cdn.vercel.app/mp3/<filename>.mp3`

Do not store cover images or MP3 files in this repository.

## API routes

- `GET /api/search?q=<query>&limit=25&access=all` — Audius search plus the PINKORITY catalogue.
- `GET /api/play?id=<track-id>` — verifies playback permissions and redirects local tracks to the CDN.
- `GET /api/catalog`, `GET /api/track`, `GET /api/trending`, `GET /api/health` — catalogue and service endpoints.

## Vercel environment variables

- `AUDIUS_API_KEY` — optional Audius API key.
