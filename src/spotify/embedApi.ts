// Loads Spotify's IFrame API once and hands back the API object.
//
// We can't fetch preview MP3s anymore (Spotify strips preview_url from the Web
// API for standard apps), so playback goes through the official embed widget,
// which plays a preview for anonymous users and the full track for listeners
// already logged into Spotify in this browser. No login flow on our side.

export interface SpotifyController {
  loadUri(uri: string): void;
  play(): void;
  pause(): void;
  togglePlay(): void;
  destroy(): void;
  addListener(event: 'ready' | 'playback_update', cb: (e: any) => void): void;
}

export interface SpotifyIFrameApi {
  createController(
    element: HTMLElement,
    options: { uri: string; width?: string | number; height?: string | number },
    callback: (controller: SpotifyController) => void,
  ): void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIFrameApi) => void;
    __spotifyIframeApi?: SpotifyIFrameApi;
  }
}

let apiPromise: Promise<SpotifyIFrameApi> | null = null;

export function loadIframeApi(): Promise<SpotifyIFrameApi> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    if (window.__spotifyIframeApi) {
      resolve(window.__spotifyIframeApi);
      return;
    }
    window.onSpotifyIframeApiReady = (api) => {
      window.__spotifyIframeApi = api;
      resolve(api);
    };
    if (!document.getElementById('spotify-iframe-api')) {
      const script = document.createElement('script');
      script.id = 'spotify-iframe-api';
      script.src = 'https://open.spotify.com/embed/iframe-api/v1';
      script.async = true;
      document.body.appendChild(script);
    }
  });
  return apiPromise;
}
