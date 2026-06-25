import type { SetSlot } from '../data/types';

interface Props {
  set: SetSlot;
  loadingArtist: string | null;
  currentArtist: string | null;
  onPlayArtist: (artistName: string) => void;
}

export function SetCard({ set, loadingArtist, currentArtist, onPlayArtist }: Props) {
  return (
    <div className="set-card">
      <div className="set-time">
        {set.start}
        <span className="set-time-sep">–</span>
        {set.end}
      </div>
      <div className="set-artists">
        {set.artists.map((artist) => {
          const isLoading = loadingArtist === artist.name;
          const isCurrent = currentArtist === artist.name;
          return (
            <button
              key={artist.id}
              className={`artist-chip${isCurrent ? ' is-current' : ''}${isLoading ? ' is-loading' : ''}`}
              onClick={() => onPlayArtist(artist.name)}
              disabled={isLoading}
              title={`Play ${artist.name}'s top track`}
            >
              {isLoading ? <span className="chip-spinner" aria-hidden /> : <span className="chip-play">▶</span>}
              <span className="chip-name">{artist.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
