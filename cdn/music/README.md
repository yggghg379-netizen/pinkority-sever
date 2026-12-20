# PINKORITY music covers

Store song cover artwork in this directory.

## Naming

- Use PNG files.
- Use lowercase, URL-safe filenames based on the track slug.
- Keep one cover per track.

Examples:

- `avtosport-ya-ne-budu-spat.png` — PINKORITY original track.
- `built-in/<track-slug>.png` — built-in catalog artwork.
- `audius/<track-id>.png` — only artwork that may legally be copied and hosted here.

## Track metadata

Set each track's `cover` field in `tracks.json` to `/cdn/music/<filename>.png` (or the relevant subfolder path).

Audius artwork should remain linked to its original Audius artwork URL unless the applicable rights and terms permit a local copy. Do not download or mirror artwork automatically without permission.
