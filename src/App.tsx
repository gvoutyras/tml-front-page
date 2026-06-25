import { useMemo, useState } from 'react';
import scheduleData from './data/schedule.json';
import type { Schedule } from './data/types';
import { StagePanel } from './components/StagePanel';
import { PlayerBar } from './components/PlayerBar';
import { usePreviewPlayer } from './usePreviewPlayer';

const schedule = scheduleData as Schedule;

export default function App() {
  const [dayIndex, setDayIndex] = useState(0);
  const [query, setQuery] = useState('');
  const player = usePreviewPlayer();

  const day = schedule.days[dayIndex];

  const stages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return day.stages;
    return day.stages
      .map((stage) => ({
        ...stage,
        sets: stage.sets.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.artists.some((a) => a.name.toLowerCase().includes(q)),
        ),
      }))
      .filter((stage) => stage.sets.length > 0);
  }, [day, query]);

  const currentArtist = player.current?.artistName ?? null;

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-title">
          <span className="app-kicker">{schedule.festival}</span>
          <h1>{schedule.weekend} · Timetable</h1>
          <p className="app-sub">Tap any artist to preview their top track.</p>
        </div>
        <input
          className="search"
          type="search"
          placeholder="Search artist or set…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </header>

      <nav className="day-tabs" aria-label="Select day">
        {schedule.days.map((d, i) => (
          <button
            key={d.date}
            className={`day-tab${i === dayIndex ? ' is-active' : ''}`}
            onClick={() => setDayIndex(i)}
          >
            <span className="day-tab-label">{d.label}</span>
            <span className="day-tab-date">
              {new Date(d.date + 'T00:00:00').toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
              })}
            </span>
          </button>
        ))}
      </nav>

      <main className="stage-grid">
        {stages.length === 0 ? (
          <p className="empty">No sets match “{query}”.</p>
        ) : (
          stages.map((stage) => (
            <StagePanel
              key={stage.name}
              stage={stage}
              loadingArtist={player.loadingArtist}
              currentArtist={currentArtist}
              onPlayArtist={player.playArtist}
            />
          ))
        )}
      </main>

      {player.notice && (
        <button className="notice" onClick={player.dismissNotice}>
          {player.notice}
        </button>
      )}

      <PlayerBar player={player} />
      {player.current && <div className="player-spacer" />}
    </div>
  );
}
