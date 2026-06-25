# Tomorrowland 2026 · Weekend 1 Timetable

A small SPA that shows the **real Tomorrowland Belgium 2026 Weekend 1** timetable
(Fri 17 / Sat 18 / Sun 19 July, all 15 stages) and lets you preview each artist's
top track from Spotify by tapping their name.

- **Vite + React + TypeScript**
- 401 sets across 15 stages, grouped by stage per day
- Tap an artist → plays their signature track in a bottom Spotify player (preview
  for anonymous listeners, full track if you're logged into Spotify in the browser)
- Live search across artists/sets, day switcher

## Run

```bash
npm install
npm run dev        # http://localhost:5173
```

The app runs with no setup. Until you add Spotify credentials, tapping an artist
opens them in Spotify instead of playing an inline preview.

## Enabling playback (Spotify)

Auth uses the Spotify Web API **Client Credentials** flow (no user login). The
client secret must stay server-side, so a tiny dev token proxy lives in
[`vite.config.ts`](vite.config.ts) and exposes `/api/spotify-token`. The browser
never sees the secret.

1. Create an app at https://developer.spotify.com/dashboard (free). The form
   requires a Redirect URI even though this flow never uses one — enter
   `http://127.0.0.1:5173/callback` (use the IP, not `localhost`).
2. Copy the env file and fill in your keys:
   ```bash
   cp .env.example .env
   # set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET
   ```
3. Restart `npm run dev`.

### How a click resolves and plays

Tapping an artist:

1. **Resolve** the track with the Web API: `GET /search?type=track&q=artist:"…"`
   ([`src/spotify/spotify.ts`](src/spotify/spotify.ts)). The top relevance hit is
   used as the artist's signature song.
2. **Play** it via Spotify's official **IFrame embed** widget
   ([`src/spotify/embedApi.ts`](src/spotify/embedApi.ts)) — a 30s preview for
   anonymous listeners, or the full track for users logged into Spotify.

> **Why the embed instead of an `<audio>` preview?** Spotify now restricts standard
> Client-Credentials apps: `GET /artists/{id}/top-tracks` returns **403**, and
> `popularity` / `preview_url` are **stripped** from API responses. Track *search*
> still works, so we resolve the track ID via search and let the embed widget handle
> playback — which needs neither `preview_url` nor user login. "Most famous song" is
> therefore approximated by search relevance (popularity ranking is no longer exposed).

## Deploy (Cloudflare Pages)

The app is a static SPA plus one serverless function. In production the token
proxy is served by [`functions/api/spotify-token.js`](functions/api/spotify-token.js)
(a Pages Function — same logic and env names as the dev proxy, so the frontend is
identical). The client secret stays server-side; the bundle never contains it.

1. Push this repo to GitHub.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
3. Build settings:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - (`functions/` at the repo root is auto-detected — no extra config.)
4. **Settings → Environment variables** — add, marked as **Secret/encrypted**:
   - `SPOTIFY_CLIENT_ID`
   - `SPOTIFY_CLIENT_SECRET`
   - `SPOTIFY_MARKET` = `BE` (optional)
5. Deploy. Inline playback works; with no env vars set it cleanly falls back to
   "open in Spotify".

Cost: comfortably within Cloudflare Pages' free tier (the function is hit roughly
once per hour per visitor, since the browser caches the token until it expires).

> **Other hosts:** the only host-specific piece is this one function. On Vercel it's
> `api/spotify-token.ts`; on Netlify a Netlify Function — same ~30 lines, same env vars.

## Refreshing the schedule data

The timetable is normalized from Tomorrowland's public lineup CDN into
[`src/data/schedule.json`](src/data/schedule.json). Raw dumps live in `raw-data/`.
To rebuild:

```bash
npm run build:schedule
```

Source endpoints (discovered from the site's `tml-live-lineup` web component):

```
config: https://artist-lineup-cdn.tomorrowland.com/config-TL26BE-<uuid>.json
stages: https://artist-lineup-cdn.tomorrowland.com/stages-TL26BE-<uuid>.json
W1:     https://artist-lineup-cdn.tomorrowland.com/TL26BE-W1-<uuid>.json
```

## Project layout

```
scripts/build-schedule.mjs   raw CDN dump -> src/data/schedule.json
vite.config.ts               dev-only Spotify token proxy
src/spotify/spotify.ts       browser Spotify client (token + track search)
src/spotify/embedApi.ts      loads Spotify's IFrame embed API
src/usePreviewPlayer.ts      player state hook (drives the embed controller)
src/components/              SetCard, StagePanel, PlayerBar
src/App.tsx                  day tabs, search, stage grid
```
