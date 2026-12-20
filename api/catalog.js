const LOCAL_TRACKS = require("../tracks.json");

module.exports = function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const q = String(req.query.q || "").trim().toLowerCase();
  const access = String(req.query.access || "all").toLowerCase();
  const limit = Math.min(Math.max(parseInt(req.query.limit || "50", 10) || 50, 1), 100);
  const offset = Math.max(parseInt(req.query.offset || "0", 10) || 0, 0);
  if (q.length > 200) return res.status(400).json({ error: "Search query is too long" });
  if (!["all", "playable", "preview", "blocked"].includes(access)) {
    return res.status(400).json({ error: "Invalid access filter" });
  }

  const all = (Array.isArray(LOCAL_TRACKS) ? LOCAL_TRACKS : []).filter(t =>
    t && typeof t.slug === "string" && /^[a-z0-9-]{1,80}$/.test(t.slug) &&
    typeof t.file === "string" && /^https:\/\/pinkori-cdn\.vercel\.app\/mp3\/[a-zA-Z0-9% ._-]+\.mp3$/i.test(t.file)
  ).map(t => ({
    id: "local-" + t.slug,
    slug: t.slug,
    title: String(t.title || "Untitled"),
    artist: String(t.artist || "Unknown Artist"),
    cover: typeof t.cover === "string" && /^https:\/\/pinkori-cdn\.vercel\.app\/picturemusic\/[a-zA-Z0-9% ._-]+\.png$/i.test(t.cover) ? t.cover : "",
    streamUrl: "/api/play?id=local-" + encodeURIComponent(t.slug),
    access: t.access === "blocked" ? "blocked" : (t.access === "preview" && typeof t.previewFile === "string" && /^https:\/\/pinkori-cdn\.vercel\.app\/mp3\/[a-zA-Z0-9% ._-]+\.mp3$/i.test(t.previewFile) ? "preview" : (t.access === "preview" ? "blocked" : "playable")),
    duration: Number.isFinite(Number(t.duration)) ? Number(t.duration) : null,
    source: "pinkori"
  })).filter(t =>
    (access === "all" || t.access === access) &&
    (!q || (t.title + " " + t.artist).toLowerCase().includes(q))
  );

  return res.status(200).json({
    total: all.length,
    limit,
    offset,
    filters: ["playable", "preview", "blocked"],
    tracks: all.slice(offset, offset + limit)
  });
};
