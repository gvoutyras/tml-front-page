import type { StageSchedule } from '../data/types';
import { SetCard } from './SetCard';

interface Props {
  stage: StageSchedule;
  loadingArtist: string | null;
  currentArtist: string | null;
  onPlayArtist: (artistName: string) => void;
}

export function StagePanel({ stage, loadingArtist, currentArtist, onPlayArtist }: Props) {
  return (
    <section className="stage-panel">
      <header className="stage-header">
        <h2>{stage.name}</h2>
        <span className="stage-count">{stage.sets.length} sets</span>
      </header>
      <div className="stage-sets">
        {stage.sets.map((set) => (
          <SetCard
            key={set.id}
            set={set}
            loadingArtist={loadingArtist}
            currentArtist={currentArtist}
            onPlayArtist={onPlayArtist}
          />
        ))}
      </div>
    </section>
  );
}
