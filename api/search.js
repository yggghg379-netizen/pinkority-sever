const API_HOSTS = [
  "https://api.audius.co/v1",
  "https://discoveryprovider.audius.co/v1"
];

const TRACK_LIMIT = 25;
const REQUEST_TIMEOUT_MS = 12000;

function audiusHeaders() {
  const headers = {
    Accept: "application/json"
  };

  if (process.env.AUDIUS_API_KEY) {
    headers["x-api-key"] = process.env.AUDIUS_API_KEY;
  }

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

      if (!response.ok) {
        throw new Error("Audius returned HTTP " + response.status);
      }

      const payload = await response.json();

      if (!payload || !Array.isArray(payload.data)) {
        throw new Error("Audius returned an invalid response");
      }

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
    return artwork
      .replace("/150x150.", "/1000x1000.")
      .replace("/480x480.", "/1000x1000.");
  }

  return artwork["1000x1000"] ||
    artwork["480x480"] ||
    artwork["150x150"] ||
    "";
}

function normalizeTrack(track) {
  if (!track || track.id === undefined || track.id === null) {
    return null;
  }

  return {
    id: String(track.id),
    title: String(track.title || "Unknown Track"),
    artist: String(
      (track.user && track.user.name) ||
      track.artist ||
      "Unknown Artist"
    ),
    cover: normalizeArtwork(track.artwork),
    streamUrl: "/api/play?id=" + encodeURIComponent(String(track.id))
  };
}

function buildSearchPath(query) {
  if (!query) {
    return "/tracks/trending?limit=" + TRACK_LIMIT;
  }

  const params = new URLSearchParams({
    query,
    limit: String(TRACK_LIMIT)
  });

  return "/tracks/search?" + params.toString();
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Range");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, OPTIONS");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const query = String(req.query.q || "").trim();

  if (query.length > 200) {
    return res.status(400).json({
      error: "Search query must be 200 characters or fewer"
    });
  }

  try {
    const tracks = await requestAudius(buildSearchPath(query));
    const results = tracks
      .map(normalizeTrack)
      .filter(Boolean);

    return res.status(200).json(results);
  } catch (error) {
    console.error("Audius search failed:", error.message);

    return res.status(503).json({
      error: "Music search is temporarily unavailable",
      tracks: []
    });
  }
};