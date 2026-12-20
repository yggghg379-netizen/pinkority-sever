# pinkority-sever

PINKORITY music search and streaming API hosted on Vercel.

## API routes

- `GET /api/search?q=<query>&limit=25&access=all` — Audius search plus PINKORI hosted catalogue.
- `GET /api/spotify-search?q=<query>&limit=20` — Spotify catalogue metadata search.
- `GET /api/play?id=<track-id>` — audio stream for supported Audius/PINKORI tracks.
- `GET /api/catalog`, `GET /api/track`, `GET /api/trending`, `GET /api/health` — catalogue and service endpoints.

Spotify search returns track title, artist, artwork and the official Spotify URL. It does not stream full Spotify songs. Spotify Web API catalog search uses the Client Credentials flow; credentials remain server-side.

## Vercel environment variables

Configure these in the Vercel project settings:

- `SPOTIFY_CLIENT_ID` — Spotify Developer app Client ID.
- `SPOTIFY_CLIENT_SECRET` — Spotify Developer app Client Secret.
- `AUDIUS_API_KEY` — optional Audius API key.

After adding or changing environment variables, redeploy the Vercel project.

Never put the Spotify Client Secret in the HTML client, mobile bundle, or a public repository.
