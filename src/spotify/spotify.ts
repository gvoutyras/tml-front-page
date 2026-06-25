// Browser-side Spotify client.
//
// Auth: fetches a short-lived token from the dev proxy (`/api/spotify-token`),
// which holds the client secret. We never touch the secret here.
//
// Resolving a track: Spotify now blocks `artists/{id}/top-tracks` (403) and
// strips `popularity`/`preview_url` for standard Client-Credentials apps, so we
// resolve an artist's signature song via TRACK SEARCH — Spotify's relevance
// ranking is the best "most famous" proxy still available without user login.
// Actual playback then happens through the official embed widget (see embedApi).
//
// If the proxy reports `not_configured` (placeholder credentials), every lookup
// resolves to `not-configured` and the UI falls back to an "open in Spotify"
// search link — so the app is fully usable without real keys.

export interface TrackResult {
  status: 'ok' | 'not-found' | 'not-configured';
  artistName: string;
  trackId?: string;
  trackName?: string;
  spotifyUrl: string; // always present: real track URL, or a search fallback
  albumArt?: string | null;
}

const SEARCH_FALLBACK = (name: string) =>
  `https://open.spotify.com/search/${encodeURIComponent(name)}`;

let tokenCache: { token: string; market: string; expiresAt: number } | null = null;
let notConfigured = false;
const trackCache = new Map<string, Promise<TrackResult>>();

async function getToken(): Promise<{ token: string; market: string } | null> {
  if (notConfigured) return null;
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt - now > 10_000) {
    return { token: tokenCache.token, market: tokenCache.market };
  }
  const res = await fetch('/api/spotify-token');
  if (res.status === 503) {
    notConfigured = true;
    return null;
  }
  if (!res.ok) throw new Error(`token proxy error: ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number; market: string };
  tokenCache = {
    token: data.access_token,
    market: data.market || 'BE',
    expiresAt: now + data.expires_in * 1000,
  };
  return { token: tokenCache.token, market: tokenCache.market };
}

interface TrackSearchResponse {
  tracks?: {
    items: Array<{
      id: string;
      name: string;
      external_urls: { spotify: string };
      album: { images: Array<{ url: string }> };
    }>;
  };
}

async function searchTrack(q: string, auth: { token: string; market: string }) {
  const res = await fetch(
    `https://api.spotify.com/v1/search?type=track&limit=1&market=${auth.market}&q=${encodeURIComponent(q)}`,
    { headers: { Authorization: `Bearer ${auth.token}` } },
  );
  if (!res.ok) throw new Error(`spotify search: ${res.status}`);
  const data = (await res.json()) as TrackSearchResponse;
  return data.tracks?.items?.[0];
}

async function resolve(artistName: string): Promise<TrackResult> {
  const auth = await getToken();
  if (!auth) {
    return { status: 'not-configured', artistName, spotifyUrl: SEARCH_FALLBACK(artistName) };
  }

  // Prefer an artist-scoped query; fall back to a loose query (handles b2b /
  // stylized names where the artist: filter is too strict).
  const track =
    (await searchTrack(`artist:"${artistName}"`, auth)) ?? (await searchTrack(artistName, auth));

  if (!track) {
    return { status: 'not-found', artistName, spotifyUrl: SEARCH_FALLBACK(artistName) };
  }

  return {
    status: 'ok',
    artistName,
    trackId: track.id,
    trackName: track.name,
    spotifyUrl: track.external_urls.spotify,
    albumArt: track.album.images.at(-1)?.url ?? track.album.images[0]?.url ?? null,
  };
}

/** Signature track for an artist, cached per name for the session. */
export function getTopTrack(artistName: string): Promise<TrackResult> {
  const key = artistName.toLowerCase();
  let p = trackCache.get(key);
  if (!p) {
    p = resolve(artistName).catch((err) => {
      trackCache.delete(key); // allow retry on transient failure
      throw err;
    });
    trackCache.set(key, p);
  }
  return p;
}
