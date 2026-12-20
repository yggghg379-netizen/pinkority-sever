const API_HOSTS = [
  "https://api.audius.co/v1",
  "https://discoveryprovider.audius.co/v1"
];

const REQUEST_TIMEOUT_MS = 20000;
const LOCAL_TRACKS = require("../tracks.json");

function audiusHeaders(req) {
  const headers = { Accept: "audio/*, application/octet-stream" };
  if (process.env.AUDIUS_API_KEY) headers["x-api-key"] = process.env.AUDIUS_API_KEY;
  if (req.headers.range) headers.Range = req.headers.range;
  return headers;
}

async function getAudiusTrack(trackId) {
  let lastError;
  for (const host of API_HOSTS) {
    try {
      const response = await fetch(host + "/tracks/" + encodeURIComponent(trackId), {
        headers: {
          Accept: "application/json",
          ...(process.env.AUDIUS_API_KEY ? { "x-api-key": process.env.AUDIUS_API_KEY } : {})
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!response.ok) throw new Error("Audius returned HTTP " + response.status);
      const payload = await response.json();
      if (payload && payload.data) return payload.data;
      throw new Error("Audius returned invalid track metadata");
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("Track metadata unavailable");
}

async function findTrackId(query) {
  const params = new URLSearchParams({ query, limit: "1" });
  let lastError;
  for (const host of API_HOSTS) {
    try {
      const response = await fetch(host + "/tracks/search?" + params.toString(), {
        headers: {
          Accept: "application/json",
          ...(process.env.AUDIUS_API_KEY ? { "x-api-key": process.env.AUDIUS_API_KEY } : {})
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!response.ok) throw new Error("Audius search returned HTTP " + response.status);
      const payload = await response.json();
      const track = Array.isArray(payload.data) ? payload.data[0] : null;
      if (track && track.id !== undefined && track.id !== null) return String(track.id);
      throw new Error("No matching track was found");
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("Track lookup failed");
}

function validTrackId(value) {
  return /^[a-zA-Z0-9_-]{1,100}$/.test(value);
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Range");
  res.setHeader("Access-Control-Expose-Headers", "Accept-Ranges, Content-Length, Content-Range, Content-Type");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, OPTIONS");
    return res.status(405).json({ error: "Method not allowed" });
  }

  let trackId = String(req.query.id || "").trim();
  if (!trackId && req.query.q) {
    const query = String(req.query.q).trim();
    if (!query || query.length > 200) return res.status(400).json({ error: "Search query must contain 1 to 200 characters" });
    try {
      trackId = await findTrackId(query);
    } catch (error) {
      console.error("Track lookup failed:", error.message);
      return res.status(404).json({ error: "Track not found" });
    }
  }

  if (!validTrackId(trackId)) return res.status(400).json({ error: "A valid track id is required" });

  if (trackId.startsWith("local-")) {
    const slug = trackId.slice("local-".length);
    const track = (Array.isArray(LOCAL_TRACKS) ? LOCAL_TRACKS : []).find(item => item && item.slug === slug);
    if (!track || typeof track.file !== "string" || !/^https:\/\/pinkori-cdn\.vercel\.app\/mp3\/[a-zA-Z0-9% ._-]+\.mp3$/i.test(track.file)) {
      return res.status(404).json({ error: "Local track not found" });
    }
    if (track.access === "blocked") return res.status(403).json({ error: "Playback is blocked for this track", access: "blocked" });
    let audioFile = track.file;
    if (track.access === "preview") {
      if (typeof track.previewFile !== "string" || !/^https:\/\/pinkori-cdn\.vercel\.app\/mp3\/[a-zA-Z0-9% ._-]+\.mp3$/i.test(track.previewFile)) {
        return res.status(403).json({ error: "Preview file is not configured", access: "blocked" });
      }
      audioFile = track.previewFile;
    }
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.redirect(302, audioFile);
  }

  let metadata;
  try {
    metadata = await getAudiusTrack(trackId);
  } catch (error) {
    console.error("Track metadata lookup failed:", error.message);
    return res.status(502).json({ error: "Could not verify track playback permissions" });
  }

  if (metadata.is_streamable !== true) {
    if (metadata.preview_url && /^https:\/\//i.test(metadata.preview_url)) {
      res.setHeader("Cache-Control", "no-store");
      return res.redirect(302, metadata.preview_url);
    }
    return res.status(403).json({ error: "Playback is blocked for this track", access: "blocked" });
  }

  let lastError;
  for (const host of API_HOSTS) {
    try {
      const upstream = await fetch(host + "/tracks/" + encodeURIComponent(trackId) + "/stream", {
        method: "GET",
        headers: audiusHeaders(req),
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });

      if ([301, 302, 303, 307, 308].includes(upstream.status)) {
        const location = upstream.headers.get("location");
        if (!location) throw new Error("Audio provider returned a redirect without a location");
        const destination = new URL(location);
        if (destination.protocol !== "https:") throw new Error("Audio provider returned an unsafe redirect");
        res.setHeader("Cache-Control", "no-store");
        return res.redirect(302, destination.toString());
      }

      if (upstream.status !== 200 && upstream.status !== 206) throw new Error("Audio provider returned HTTP " + upstream.status);
      const contentType = upstream.headers.get("content-type") || "application/octet-stream";
      if (!contentType.toLowerCase().startsWith("audio/") && !contentType.toLowerCase().includes("application/octet-stream")) {
        throw new Error("Audio provider did not return an audio response");
      }

      res.status(upstream.status);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Accept-Ranges", upstream.headers.get("accept-ranges") || "bytes");
      res.setHeader("Cache-Control", "no-store");
      const contentLength = upstream.headers.get("content-length");
      const contentRange = upstream.headers.get("content-range");
      if (contentLength) res.setHeader("Content-Length", contentLength);
      if (contentRange) res.setHeader("Content-Range", contentRange);
      if (!upstream.body) throw new Error("Audio provider returned an empty response");

      const { Readable } = require("node:stream");
      return Readable.fromWeb(upstream.body).pipe(res);
    } catch (error) {
      lastError = error;
      console.error("Audio stream failed:", host, error.message);
    }
  }
  return res.status(502).json({ error: "Audio stream is temporarily unavailable" });
};
