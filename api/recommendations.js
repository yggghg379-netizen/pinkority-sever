const API_HOSTS = ["https://api.audius.co/v1", "https://discoveryprovider.audius.co/v1"];
const LOCAL_TRACKS = require("../tracks.json");
const LIMIT = 20;
function normalizeArtwork(a) {
  if (!a) return "";
  if (typeof a === "string") return a.replace("/150x150.", "/1000x1000.").replace("/480x480.", "/1000x1000.");
  return a["1000x1000"] || a["480x480"] || a["150x150"] || "";
}
function normalizeRemote(t) {
  if (!t || t.id == null) return null;
  return { id: String(t.id), title: String(t.title || "Unknown Track"), artist: String((t.user && t.user.name) || t.artist || "Unknown Artist"), cover: normalizeArtwork(t.artwork), streamUrl: "/api/play?id=" + encodeURIComponent(String(t.id)), access: t.is_streamable === true ? "playable" : (t.preview_url ? "preview" : "blocked"), duration: Number.isFinite(Number(t.duration)) ? Number(t.duration) : null, source: "audius" };
}
function localTracks() {
  return (Array.isArray(LOCAL_TRACKS) ? LOCAL_TRACKS : []).filter(t => t && typeof t.slug === "string" && /^[a-z0-9-]{1,80}$/.test(t.slug) && typeof t.file === "string" && t.file.startsWith("https://pinkori-cdn.vercel.app/mp3/") && (!t.cover || (typeof t.cover === "string" && t.cover.startsWith("https://pinkori-cdn.vercel.app/picturemusic/"))) && t.access !== "blocked" && t.access !== "preview").map(t => ({ id: "local-" + t.slug, slug: t.slug, title: String(t.title || "Untitled"), artist: String(t.artist || "Unknown Artist"), cover: t.cover || "", streamUrl: "/api/play?id=local-" + encodeURIComponent(t.slug), access: "playable", duration: Number.isFinite(Number(t.duration)) ? Number(t.duration) : null, source: "pinkori" }));
}
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") { res.setHeader("Allow", "GET, OPTIONS"); return res.status(405).json({ error: "Method not allowed" }); }
  const limit = Math.min(Math.max(parseInt(req.query.limit || LIMIT, 10) || LIMIT, 1), 50);
  const local = localTracks();
  try {
    let lastError;
    for (const host of API_HOSTS) {
      try {
        const response = await fetch(host + "/tracks/trending?limit=" + limit, { headers: { Accept: "application/json", ...(process.env.AUDIUS_API_KEY ? { "x-api-key": process.env.AUDIUS_API_KEY } : {}) }, signal: AbortSignal.timeout(12000) });
        if (!response.ok) throw new Error("Audius returned HTTP " + response.status);
        const payload = await response.json();
        if (!payload || !Array.isArray(payload.data)) throw new Error("Invalid Audius response");
        const seen = new Set(local.map(t => (t.title + "|" + t.artist).toLocaleLowerCase()));
        const remote = payload.data.map(normalizeRemote).filter(Boolean).filter(t => { const key = (t.title + "|" + t.artist).toLocaleLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; });
        return res.status(200).json([...local, ...remote].slice(0, limit));
      } catch (error) { lastError = error; }
    }
    throw lastError || new Error("Audius unavailable");
  } catch (error) {
    console.error("Music recommendations failed:", error.message);
    if (local.length) return res.status(200).json(local.slice(0, limit));
    return res.status(503).json({ error: "Music recommendations are temporarily unavailable", tracks: [] });
  }
}