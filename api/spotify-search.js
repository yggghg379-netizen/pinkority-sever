let cachedToken = null;
let tokenExpiresAt = 0;

const TOKEN_URL = "https://accounts.spotify.com/api/token";
const API_URL = "https://api.spotify.com/v1";

async function getSpotifyToken() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    const error = new Error("Spotify API credentials are not configured");
    error.statusCode = 503;
    throw error;
  }

  if (cachedToken && Date.now() < tokenExpiresAt - 60000) return cachedToken;

  const basic = Buffer.from(clientId + ":" + clientSecret).toString("base64");
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: "Basic " + basic,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    const error = new Error("Spotify token request failed with HTTP " + response.status);
    error.statusCode = 502;
    throw error;
  }

  const data = await response.json();
  cachedToken = data.access_token;
  tokenExpiresAt = Date.now() + Number(data.expires_in || 3600) * 1000;
  return cachedToken;
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, OPTIONS");
    return res.status(405).json({ error: "Method not allowed", tracks: [] });
  }

  const query = String(req.query.q || "").trim();
  const limit = Math.min(Math.max(parseInt(req.query.limit || "20", 10) || 20, 1), 50);
  if (!query) return res.status(200).json({ tracks: [] });
  if (query.length > 200) {
    return res.status(400).json({ error: "Search query must be 200 characters or fewer", tracks: [] });
  }

  try {
    const token = await getSpotifyToken();
    const params = new URLSearchParams({
      q: query,
      type: "track",
      limit: String(limit),
      market: "US"
    });
    const response = await fetch(API_URL + "/search?" + params.toString(), {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    });

    if (response.status === 401) {
      cachedToken = null;
      tokenExpiresAt = 0;
      throw new Error("Spotify access token was rejected");
    }
    if (!response.ok) throw new Error("Spotify search failed with HTTP " + response.status);

    const payload = await response.json();
    const items = payload?.tracks?.items || [];
    const tracks = items.map(track => {
      const artistNames = Array.isArray(track.artists) ? track.artists.map(a => a.name).filter(Boolean) : [];
      const images = track.album?.images || [];
      return {
        id: "spotify-" + track.id,
        title: track.name || "Unknown Track",
        artist: artistNames.join(", ") || "Unknown Artist",
        cover: images[0]?.url || "",
        spotifyUrl: track.external_urls?.spotify || ("https://open.spotify.com/track/" + track.id),
        source: "spotify",
        duration: Number.isFinite(Number(track.duration_ms)) ? Math.round(Number(track.duration_ms) / 1000) : null,
        access: "spotify"
      };
    });

    return res.status(200).json({ source: "spotify", tracks });
  } catch (error) {
    console.error("Spotify search error:", error.message);
    return res.status(error.statusCode || 502).json({
      error: error.message || "Spotify search is temporarily unavailable",
      tracks: []
    });
  }
};
