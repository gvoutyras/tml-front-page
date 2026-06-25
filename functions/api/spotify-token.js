// Cloudflare Pages Function — production counterpart of the dev token proxy in
// vite.config.ts. File-based routing maps this to GET /api/spotify-token.
//
// Holds the Spotify client secret server-side (set as encrypted env vars in the
// Cloudflare Pages dashboard) and returns a short-lived Client-Credentials token.
// The browser caches the token until it expires, so this is hit ~once per hour
// per visitor. The frontend is identical in dev and prod.
//
// Required env vars (Pages → Settings → Environment variables):
//   SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET  (encrypted)
//   SPOTIFY_MARKET (optional, defaults to BE)

const PLACEHOLDERS = new Set(['your_spotify_client_id_here', 'your_spotify_client_secret_here']);

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      // Token is per-visitor and short-lived; don't let any CDN cache it.
      'cache-control': 'no-store',
    },
  });
}

export async function onRequestGet(context) {
  const { env } = context;
  const clientId = env.SPOTIFY_CLIENT_ID;
  const clientSecret = env.SPOTIFY_CLIENT_SECRET;
  const market = env.SPOTIFY_MARKET || 'BE';

  const configured =
    clientId && clientSecret && !PLACEHOLDERS.has(clientId) && !PLACEHOLDERS.has(clientSecret);
  if (!configured) {
    return json({ error: 'not_configured' }, 503);
  }

  try {
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: 'Basic ' + btoa(`${clientId}:${clientSecret}`),
      },
      body: 'grant_type=client_credentials',
    });
    if (!res.ok) {
      return json({ error: 'token_failed', status: res.status }, 502);
    }
    const data = await res.json();
    return json({ access_token: data.access_token, expires_in: data.expires_in, market }, 200);
  } catch (err) {
    return json({ error: 'token_failed', message: String(err) }, 502);
  }
}
