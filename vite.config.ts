import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Dev-only token proxy.
 *
 * The browser must never see the Spotify client secret, so the Client
 * Credentials exchange happens here in the dev server. The SPA fetches a
 * short-lived token from `/api/spotify-token`; this middleware mints and caches
 * it. If credentials aren't configured it returns 503 `not_configured`, and the
 * app degrades to "open in Spotify" links.
 *
 * For production you'd reimplement this single endpoint as a serverless
 * function (Vercel/Netlify/Lambda) holding the same env vars.
 */
function spotifyTokenProxy(env: Record<string, string>): Plugin {
  const clientId = env.SPOTIFY_CLIENT_ID;
  const clientSecret = env.SPOTIFY_CLIENT_SECRET;
  const market = env.SPOTIFY_MARKET || 'BE';

  const configured =
    !!clientId &&
    !!clientSecret &&
    clientId !== 'your_spotify_client_id_here' &&
    clientSecret !== 'your_spotify_client_secret_here';

  let cache: { token: string; expiresAt: number } | null = null;

  async function getToken(): Promise<{ token: string; expiresIn: number }> {
    const now = Date.now();
    if (cache && cache.expiresAt - now > 10_000) {
      return { token: cache.token, expiresIn: Math.floor((cache.expiresAt - now) / 1000) };
    }
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64'),
      },
      body: 'grant_type=client_credentials',
    });
    if (!res.ok) {
      throw new Error(`Spotify token request failed: ${res.status} ${await res.text()}`);
    }
    const data = (await res.json()) as { access_token: string; expires_in: number };
    cache = { token: data.access_token, expiresAt: now + data.expires_in * 1000 };
    return { token: data.access_token, expiresIn: data.expires_in };
  }

  return {
    name: 'spotify-token-proxy',
    configureServer(server) {
      server.middlewares.use('/api/spotify-token', async (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (!configured) {
          res.statusCode = 503;
          res.end(JSON.stringify({ error: 'not_configured' }));
          return;
        }
        try {
          const { token, expiresIn } = await getToken();
          res.statusCode = 200;
          res.end(JSON.stringify({ access_token: token, expires_in: expiresIn, market }));
        } catch (err) {
          res.statusCode = 502;
          res.end(JSON.stringify({ error: 'token_failed', message: String(err) }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), spotifyTokenProxy(env)],
  };
});
