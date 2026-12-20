const LOCAL_TRACKS = require("../tracks.json");
const API_HOSTS = ["https://api.audius.co/v1", "https://discoveryprovider.audius.co/v1"];

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const id = String(req.query.id || "").trim();
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id)) return res.status(400).json({ error: "A valid track id is required" });

  if (id.startsWith("local-")) {
    const slug = id.slice(6);
    const t = (Array.isArray(LOCAL_TRACKS) ? LOCAL_TRACKS : []).find(x => x && x.slug === slug);
    if (!t) return res.status(404).json({ error: "Track not found" });
    return res.status(200).json({
      id, slug, title: t.title || "Untitled", artist: t.artist || "Unknown Artist",
      cover: typeof t.cover === "string" && /^https:\/\/pinkori-cdn\.vercel\.app\/picturemusic\/[a-zA-Z0-9% ._-]+\.png$/i.test(t.cover) ? t.cover : "", streamUrl: "/api/play?id=" + encodeURIComponent(id),
      access: t.access === "blocked" ? "blocked" : (t.access === "preview" && typeof t.previewFile === "string" && /^https:\/\/pinkori-cdn\.vercel\.app\/mp3\/[a-zA-Z0-9% ._-]+\.mp3$/i.test(t.previewFile) ? "preview" : (t.access === "preview" ? "blocked" : "playable")),
      duration: Number.isFinite(Number(t.duration)) ? Number(t.duration) : null,
      source: "pinkori"
    });
  }

  let lastError;
  for (const host of API_HOSTS) {
    try {
      const response = await fetch(host + "/tracks/" + encodeURIComponent(id), {
        headers: { Accept: "application/json", ...(process.env.AUDIUS_API_KEY ? { "x-api-key": process.env.AUDIUS_API_KEY } : {}) },
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error("Audius HTTP " + response.status);
      const payload = await response.json();
      const t = payload && payload.data;
      if (!t) return res.status(404).json({ error: "Track not found" });
      const access = t.is_streamable === false ? (t.preview_url ? "preview" : "blocked") : (t.is_streamable === true ? "playable" : (t.preview_url ? "preview" : "blocked"));
      return res.status(200).json({
        id: String(t.id), title: t.title || "Unknown Track",
        artist: t.user && t.user.name || "Unknown Artist",
        cover: t.artwork && (t.artwork["1000x1000"] || t.artwork["480x480"] || t.artwork["150x150"]) || "",
        duration: Number.isFinite(Number(t.duration)) ? Number(t.duration) : null,
        access, source: "audius",
        streamUrl: access === "blocked" ? null : "/api/play?id=" + encodeURIComponent(String(t.id))
      });
    } catch (error) { lastError = error; }
  }
  console.error("Track details failed:", lastError && lastError.message);
  return res.status(503).json({ error: "Track details are temporarily unavailable" });
};
