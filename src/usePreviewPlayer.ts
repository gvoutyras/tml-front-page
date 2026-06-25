import { useCallback, useRef, useState } from 'react';
import { getTopTrack, type TrackResult } from './spotify/spotify';
import { loadIframeApi, type SpotifyController } from './spotify/embedApi';

export interface PlayerState {
  /** Artist name currently being resolved (chip shows a spinner). */
  loadingArtist: string | null;
  /** The track loaded into the embed, if any. */
  current: TrackResult | null;
  isPlaying: boolean;
  /** Transient message, e.g. why a track couldn't load. */
  notice: string | null;
}

export interface PlayerControls extends PlayerState {
  /** The element the Spotify embed iframe attaches to. */
  hostRef: React.RefObject<HTMLDivElement>;
  /** Resolve an artist's signature track and play it in the embed. */
  playArtist: (artistName: string) => void;
  togglePlay: () => void;
  stop: () => void;
  dismissNotice: () => void;
}

export function usePreviewPlayer(): PlayerControls {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SpotifyController | null>(null);

  const [loadingArtist, setLoadingArtist] = useState<string | null>(null);
  const [current, setCurrent] = useState<TrackResult | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Create the controller lazily with the first real track (avoids an
  // empty-URI player); reuse it for every track after that.
  const playTrack = useCallback(async (track: TrackResult) => {
    const uri = `spotify:track:${track.trackId}`;
    setCurrent(track);

    if (controllerRef.current) {
      controllerRef.current.loadUri(uri);
      controllerRef.current.play();
      return;
    }

    const api = await loadIframeApi();
    if (!hostRef.current || controllerRef.current) return;
    api.createController(hostRef.current, { uri, width: '100%', height: 80 }, (controller) => {
      controllerRef.current = controller;
      controller.addListener('playback_update', (e: any) => setIsPlaying(!e?.data?.isPaused));
      controller.play();
    });
  }, []);

  const playArtist = useCallback(
    (artistName: string) => {
      setNotice(null);
      setLoadingArtist(artistName);
      getTopTrack(artistName)
        .then((track) => {
          setLoadingArtist((cur) => (cur === artistName ? null : cur));
          if (track.status === 'ok' && track.trackId) {
            void playTrack(track);
            return;
          }
          const why =
            track.status === 'not-configured'
              ? 'Spotify not configured — opening in Spotify.'
              : `Couldn't find a track for ${track.artistName} — opening Spotify search.`;
          setNotice(why);
          window.open(track.spotifyUrl, '_blank', 'noopener,noreferrer');
        })
        .catch(() => {
          setLoadingArtist((cur) => (cur === artistName ? null : cur));
          setNotice(`Couldn't load ${artistName}. Try again.`);
        });
    },
    [playTrack],
  );

  const togglePlay = useCallback(() => {
    controllerRef.current?.togglePlay();
  }, []);

  const stop = useCallback(() => {
    controllerRef.current?.pause();
    setCurrent(null);
    setIsPlaying(false);
  }, []);

  const dismissNotice = useCallback(() => setNotice(null), []);

  return {
    hostRef,
    loadingArtist,
    current,
    isPlaying,
    notice,
    playArtist,
    togglePlay,
    stop,
    dismissNotice,
  };
}
