// Vercel Serverless Function — production counterpart of the dev token proxy in
// vite.config.ts. Vercel maps api/spotify-token.js to GET /api/spotify-token.
//
// Holds the Spotify client secret server-side (set as env vars in the Vercel
// project settings) and returns a short-lived Client-Credentials token. The
// browser caches the token until it expires, so this is hit ~once per hour per
// visitor. The frontend is identical in dev and prod.
//
// Required env vars (Vercel → Settings → Environment Variables):
//   SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET
//   SPOTIFY_MARKET (optional, defaults to BE)

const PLACEHOLDERS = new Set(['your_spotify_client_id_here', 'your_spotify_client_secret_here']);

export default async function handler(req, res) {
  // Token is per-visitor and short-lived; never cache it at the edge.
  res.setHeader('Cache-Control', 'no-store');

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const market = process.env.SPOTIFY_MARKET || 'BE';

  const configured =
    clientId && clientSecret && !PLACEHOLDERS.has(clientId) && !PLACEHOLDERS.has(clientSecret);
  if (!configured) {
    res.status(503).json({ error: 'not_configured' });
    return;
  }

  try {
    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${auth}`,
      },
      body: 'grant_type=client_credentials',
    });
    if (!tokenRes.ok) {
      res.status(502).json({ error: 'token_failed', status: tokenRes.status });
      return;
    }
    const data = await tokenRes.json();
    res.status(200).json({ access_token: data.access_token, expires_in: data.expires_in, market });
  } catch (err) {
    res.status(502).json({ error: 'token_failed', message: String(err) });
  }
}
