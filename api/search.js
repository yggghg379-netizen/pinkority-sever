const API_HOSTS = [
  "https://api.audius.co/v1",
  "https://discoveryprovider.audius.co/v1"
];

const TRACK_LIMIT = 25;
const MAX_LIMIT = 50;
const REQUEST_TIMEOUT_MS = 12000;
const LOCAL_TRACKS = require("../tracks.json");

function audiusHeaders() {
  const headers = { Accept: "application/json" };
  if (process.env.AUDIUS_API_KEY) headers["x-api-key"] = process.env.AUDIUS_API_KEY;
  return headers;
}

async function requestAudius(path) {
  let lastError;
  for (const host of API_HOSTS) {
    try {
      const response = await fetch(host + path, {
        method: "GET",
        headers: audiusHeaders(),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!response.ok) throw new Error("Audius returned HTTP " + response.status);
      const payload = await response.json();
      if (!payload || !Array.isArray(payload.data)) throw new Error("Audius returned an invalid response");
      return payload.data;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("Audius is unavailable");
}

function normalizeArtwork(artwork) {
  if (!artwork) return "";
  if (typeof artwork === "string") {
    return artwork.replace("/150x150.", "/1000x1000.").replace("/480x480.", "/1000x1000.");
  }
  return artwork["1000x1000"] || artwork["480x480"] || artwork["150x150"] || "";
}

function normalizeAudiusTrack(track) {
  if (!track || track.id === undefined || track.id === null) return null;
  const access = track.is_streamable === false
    ? (track.preview_url ? "preview" : "blocked")
    : (track.is_streamable === true ? "playable" : (track.preview_url ? "preview" : "blocked"));
  return {
    id: String(track.id),
    title: String(track.title || "Unknown Track"),
    artist: String((track.user && track.user.name) || track.artist || "Unknown Artist"),
    cover: normalizeArtwork(track.artwork),
    streamUrl: "/api/play?id=" + encodeURIComponent(String(track.id)),
    access,
    duration: Number.isFinite(Number(track.duration)) ? Number(track.duration) : null,
    source: "audius"
  };
}

function getLocalTracks(query) {
  const q = String(query || "").toLocaleLowerCase();
  return (Array.isArray(LOCAL_TRACKS) ? LOCAL_TRACKS : [])
    .filter(track =>
      track &&
      typeof track.slug === "string" &&
      /^[a-z0-9-]{1,80}$/.test(track.slug) &&
      typeof track.file === "string" &&
      /^https:\/\/pinkori-cdn\.vercel\.app\/mp3\/[a-zA-Z0-9% ._-]+\.mp3$/i.test(track.file) &&
      typeof track.cover === "string" &&
      /^https:\/\/pinkori-cdn\.vercel\.app\/picturemusic\/[a-zA-Z0-9% ._-]+\.png$/i.test(track.cover) &&
      (!q || [track.title, track.artist].some(value =>
        String(value || "").toLocaleLowerCase().includes(q)
      ))
    )
    .map(track => ({
      id: "local-" + track.slug,
      slug: track.slug,
      title: String(track.title || "Untitled"),
      artist: String(track.artist || "Unknown Artist"),
      cover: track.cover,
      streamUrl: "/api/play?id=local-" + encodeURIComponent(track.slug),
      access: track.access === "blocked" ? "blocked" : (track.access === "preview" && typeof track.previewFile === "string" && /^https:\/\/pinkori-cdn\.vercel\.app\/mp3\/[a-zA-Z0-9% ._-]+\.mp3$/i.test(track.previewFile) ? "preview" : (track.access === "preview" ? "blocked" : "playable")),
      duration: Number.isFinite(Number(track.duration)) ? Number(track.duration) : null,
      source: "pinkori"
    }));
}

function buildSearchPath(query, limit) {
  if (!query) return "/tracks/trending?limit=" + limit;
  return "/tracks/search?" + new URLSearchParams({
    query,
    limit: String(limit)
  }).toString();
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Range");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, OPTIONS");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const query = String(req.query.q || "").trim();
  const accessFilter = String(req.query.access || "all").toLowerCase();
  const limit = Math.min(Math.max(parseInt(req.query.limit || TRACK_LIMIT, 10) || TRACK_LIMIT, 1), MAX_LIMIT);
  if (query.length > 200) return res.status(400).json({ error: "Search query must be 200 characters or fewer" });
  if (!["all", "playable", "preview", "blocked"].includes(accessFilter)) {
    return res.status(400).json({ error: "access must be all, playable, preview, or blocked" });
  }

  const localTracks = getLocalTracks(query);
  try {
    const remoteTracks = await requestAudius(buildSearchPath(query, limit));
    const results = remoteTracks.map(normalizeAudiusTrack).filter(Boolean);
    // Keep PINKORI releases first and avoid duplicate tracks returned by Audius.
    const seen = new Set();
    const combined = [...localTracks, ...results].filter(track => {
      const key = (String(track.title || "").trim().toLocaleLowerCase() + "|" +
        String(track.artist || "").trim().toLocaleLowerCase());
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const filtered = accessFilter === "all" ? combined : combined.filter(track => track.access === accessFilter);
    return res.status(200).json(filtered.slice(0, limit));
  } catch (error) {
    console.error("Audius search failed:", error.message);
    const filteredLocal = accessFilter === "all" ? localTracks : localTracks.filter(track => track.access === accessFilter);
    if (filteredLocal.length) return res.status(200).json(filteredLocal.slice(0, limit));
    return res.status(503).json({ error: "Music search is temporarily unavailable", tracks: [] });
  }
};
