const API_HOSTS = ["https://api.audius.co/v1", "https://discoveryprovider.audius.co/v1"];
const LOCAL_TRACKS = require("../tracks.json");

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const limit = Math.min(Math.max(parseInt(req.query.limit || "20", 10) || 20, 1), 50);
  const local = (Array.isArray(LOCAL_TRACKS) ? LOCAL_TRACKS : []).filter(t =>
    t && typeof t.slug === "string" && typeof t.file === "string" && /^[a-zA-Z0-9 ._-]+\.mp3$/i.test(t.file)
  ).map(t => ({
    id: "local-" + t.slug, title: t.title || "Untitled", artist: t.artist || "Unknown Artist",
    cover: t.cover || "", streamUrl: "/api/play?id=local-" + encodeURIComponent(t.slug),
    access: t.access === "blocked" ? "blocked" : (t.access === "preview" && typeof t.previewFile === "string" && /^[a-zA-Z0-9 ._-]+\\.mp3$/i.test(t.previewFile) ? "preview" : (t.access === "preview" ? "blocked" : "playable")), source: "pinkori"
  }));

  for (const host of API_HOSTS) {
    try {
      const response = await fetch(host + "/tracks/trending?limit=" + limit, {
        headers: { Accept: "application/json", ...(process.env.AUDIUS_API_KEY ? { "x-api-key": process.env.AUDIUS_API_KEY } : {}) },
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error("Audius HTTP " + response.status);
      const payload = await response.json();
      const remote = (Array.isArray(payload.data) ? payload.data : []).map(t => {
        const access = t.is_streamable === false ? (t.preview_url ? "preview" : "blocked") : (t.is_streamable === true ? "playable" : (t.preview_url ? "preview" : "blocked"));
        return {
          id: String(t.id), title: t.title || "Unknown Track",
          artist: t.user && t.user.name || "Unknown Artist",
          cover: t.artwork && (t.artwork["1000x1000"] || t.artwork["480x480"] || t.artwork["150x150"]) || "",
          streamUrl: "/api/play?id=" + encodeURIComponent(String(t.id)), access, source: "audius"
        };
      });
      return res.status(200).json({ tracks: [...local, ...remote].slice(0, limit) });
    } catch (error) { console.error("Trending request failed:", error.message); }
  }
  return res.status(200).json({ tracks: local.slice(0, limit), fallback: true });
};
