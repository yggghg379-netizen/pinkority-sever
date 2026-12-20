# PINKORITY media uploads

Media files are stored by the separate `pinkori-cdn` project, not in this API repository.

## CDN paths

- MP3: `https://pinkori-cdn.vercel.app/mp3/<filename>.mp3`
- PNG cover: `https://pinkori-cdn.vercel.app/picturemusic/<filename>.png`
- Upload token endpoint: `https://pinkori-cdn.vercel.app/api/upload`

The CDN uses a private Vercel Blob store and serves media through the CDN project's Functions so stable `pinkori-cdn.vercel.app` URLs remain in use.

## One-time Vercel setup

1. Open the Vercel project connected to `yggghg379-netizen/pinkori-cdn`.
2. In **Storage**, create a **private Blob** store and connect it to the Production environment.
3. Add a read-write token to the project connection so `BLOB_READ_WRITE_TOKEN` is available to Functions.
4. Add the environment variable `PINKORITY_UPLOAD_SECRET` with a long, random private value. Never put this value in GitHub or public client code.
5. Redeploy the CDN project after the variables are available.

The player asks for this upload password when a file is sent. It is checked by the CDN function before a client upload token is issued. The browser uploads directly to Blob, so large MP3 files do not pass through the Vercel Function request body.

## Allowed files

- `mp3/`: MP3 only, up to 250 MB.
- `picturemusic/`: PNG only, up to 20 MB.

The CDN delivery routes are:

- `GET /mp3/<filename>.mp3`
- `GET /picturemusic/<filename>.png`

## Catalog

After uploading media, add its stable CDN URLs to `tracks.json` in this repository:

```json
[
  {
    "slug": "example-track",
    "title": "Example Track",
    "artist": "Artist",
    "file": "https://pinkori-cdn.vercel.app/mp3/example-track.mp3",
    "cover": "https://pinkori-cdn.vercel.app/picturemusic/example-track.png"
  }
]
```

Then the music API exposes the release through `/api/catalog`, `/api/search`, and `/api/play`.

## API

- `GET /api/search?q=title&access=playable&limit=25`
- `GET /api/catalog?q=title&access=all&limit=50&offset=0`
- `GET /api/track?id=local-example`
- `GET /api/play?id=local-example`
- `GET /api/trending?limit=20`
- `GET /api/health`

Audius results remain separate from uploaded PINKORITY releases.
