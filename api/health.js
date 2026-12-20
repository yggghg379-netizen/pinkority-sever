module.exports = function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  return res.status(200).json({
    ok: true,
    service: "PINKORI Music API",
    catalog: "tracks.json",
    mediaHost: "https://pinkori-cdn.vercel.app",
    localAudio: "https://pinkori-cdn.vercel.app/mp3/",
    artwork: "https://pinkori-cdn.vercel.app/picturemusic/",
    uploadEndpoint: "https://pinkori-cdn.vercel.app/api/upload",
    providers: ["pinkori", "audius"],
    endpoints: ["/api/search", "/api/catalog", "/api/track", "/api/play", "/api/trending", "/api/health"],
    accessTypes: ["playable", "preview", "blocked"]
  });
};
