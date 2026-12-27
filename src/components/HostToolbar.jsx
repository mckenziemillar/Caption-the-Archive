import { useState } from 'react';
import Character from './Character';

const ACTION = 'px-4 pb-1 pt-2 font-bold enabled:hover:bg-white enabled:hover:text-ink disabled:opacity-60';

export default function HostToolbar({ state, online, send }) {
  const [kicking, setKicking] = useState(false);
  const [error, setError] = useState(null);
  const { phase, players, photoCount, minPhotos } = state;
  const needed = minPhotos - photoCount;

  async function run(event, payload) {
    const { error } = await send(event, payload);
    setError(error);
  }

  function kick(player) {
    setKicking(false);
    run('host:kick', { seat: player.seat });
  }

  return (
    <footer className="relative z-20 flex min-h-16 shrink-0 items-center gap-3 bg-ink px-8 text-base">
      <span className="mr-auto" role="status">
        {!online ? 'Reconnecting…' : error ?? `Room ${state.roomCode}`}
      </span>
      {state.canControl && (
        <>
          {players.length > 0 && (
            <button type="button" className={ACTION} aria-expanded={kicking} onClick={() => setKicking(!kicking)}>Kick player</button>
          )}
          {phase === 'LOBBY' && (
            <button type="button" className={`${ACTION} ${needed > 0 ? '' : 'bg-white text-ink'}`} disabled={needed > 0} onClick={() => run('host:start')}>
              {needed > 0 ? `${needed} more ${needed === 1 ? 'photo' : 'photos'} to start` : 'Start game'}
            </button>
          )}
          {phase === 'GAME_OVER' && (
            <button type="button" className={`${ACTION} bg-white text-ink`} onClick={() => run('host:again')}>Play again</button>
          )}
          {phase !== 'LOBBY' && phase !== 'GAME_OVER' && (
            <button type="button" className={ACTION} onClick={() => run('host:next', { phase, matchupId: state.matchup?.id })}>Skip ahead</button>
          )}
        </>
      )}
      {kicking && (
        <div className="absolute bottom-full right-8 w-120 bg-ink p-4">
          <p className="mb-2 px-2 text-lg">Who should leave the game?</p>
          <div className="grid max-h-[60dvh] grid-cols-2 overflow-y-auto">
            {players.map((p) => (
              <button key={p.seat} type="button" onClick={() => kick(p)}
                className="flex items-center gap-2 px-2 py-1 text-left font-bold hover:bg-azure">
                <Character index={p.character} mood="sad" className="w-9 shrink-0" />
                <span className="truncate pt-1">{p.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </footer>
  );
}
