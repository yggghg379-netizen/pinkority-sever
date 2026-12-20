# pinkority-sever

PINKORITY music search and streaming API hosted on Vercel.

## API routes

- `GET /api/search?q=<query>&limit=25&access=all` — Audius search plus PINKORI hosted catalogue.
- `GET /api/play?id=<track-id>` — audio stream for supported Audius/PINKORI tracks.
- `GET /api/catalog`, `GET /api/track`, `GET /api/trending`, `GET /api/health` — catalogue and service endpoints.

## Vercel environment variables

- `AUDIUS_API_KEY` — optional Audius API key.
