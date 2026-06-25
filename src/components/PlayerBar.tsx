import type { PlayerControls } from '../usePreviewPlayer';

export function PlayerBar({ player }: { player: PlayerControls }) {
  const { current, hostRef, stop } = player;

  // The host stays mounted always so the Spotify embed controller can attach;
  // the bar slides into view once a track is chosen.
  return (
    <div className={`player-bar${current ? ' is-active' : ''}`} role="region" aria-label="Now playing">
      <div className="player-inner">
        <div className="player-caption">
          {current && (
            <>
              <span className="player-label">
                Top track · <strong>{current.artistName}</strong>
              </span>
              <a
                className="player-link"
                href={current.spotifyUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open in Spotify
              </a>
              <button className="player-close" onClick={stop} aria-label="Close player">
                ✕
              </button>
            </>
          )}
        </div>
        {/* Spotify embed iframe attaches here. */}
        <div className="player-embed" ref={hostRef} />
      </div>
    </div>
  );
}
