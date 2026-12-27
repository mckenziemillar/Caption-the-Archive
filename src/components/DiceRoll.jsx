import { useEffect, useMemo, useState } from 'react';
import Character from './Character';

const SPIN_MS = 4600; // the rest of the 7 seconds shows who it landed on

// Where the pips go on each face of the die, on a 3 x 3 grid.
const PIPS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
// The front face ends up facing everyone. Once the dice stop, it shows who was picked.
const FACES = [
  ['front', null],
  ['back', 6],
  ['right', 3],
  ['left', 4],
  ['top', 2],
  ['bottom', 5],
];

// A highlight hops from player to player, slowing down until it stops on the picker.
function useSchedule(count, target) {
  return useMemo(() => {
    let steps = 26;
    while (steps % count !== target % count) steps++;
    const raw = Array.from({ length: steps }, (_, i) => 60 + 380 * (i / steps) ** 2.6);
    const scale = SPIN_MS / raw.reduce((a, b) => a + b, 0);
    let at = 0;
    return raw.map((ms) => (at += ms * scale));
  }, [count, target]);
}

function useElapsed(state) {
  const [start] = useState(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const already = state.durationMs - Math.max(0, state.deadline - Date.now());
    return Date.now() - (reduced ? SPIN_MS : already);
  });
  // How far into the roll this screen joined, so the CSS spin starts at the same point.
  const [offset] = useState(() => Date.now() - start);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let frame;
    const tick = () => {
      setNow(Date.now());
      if (Date.now() - start < SPIN_MS + 100) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [start]);
  return [now - start, offset];
}

export default function DiceRoll({ state }) {
  // Only the players who tied for the best photo are in the running.
  const players = [...(state.rollPool ?? state.players)].sort((a, b) => a.seat - b.seat);
  const tie = players.length < state.players.length;
  const target = players.findIndex((p) => p.seat === state.picker.seat);
  const schedule = useSchedule(players.length, target);
  const [elapsed, offset] = useElapsed(state);
  const done = elapsed >= SPIN_MS;
  const step = schedule.findIndex((at) => at > elapsed);
  const lit = done ? target : (step === -1 ? target : step % players.length);

  return (
    <div className="mx-auto flex h-full max-w-[calc(var(--u)*96)] flex-col items-center justify-between pb-14 pt-6">
      <div className="text-center">
        <p className="shout text-2xl">Final round</p>
        <h1 className="shout mt-1 text-4xl" aria-live="polite">
          {done ? `${state.picker.name} picks the photo` : tie ? "It's a tie! The dice decide who picks" : 'Who picks the final photo?'}
        </h1>
      </div>

      <div className="dice-stage" style={{ animationDelay: `${-offset}ms` }}>
        <div className="die" style={{ animationDelay: `${-offset}ms` }}>
          {FACES.map(([side, face]) => {
            const value = face ?? (done ? null : 1);
            return (
            <div key={side} className={`die-face die-${side}`} style={value ? undefined : { background: '#fff', padding: '4%' }}>
              {value
                ? Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[value].includes(i) ? 'pip' : ''} />)
                : <Character index={state.picker.character} mood="happy" className="col-span-3 row-span-3 m-auto w-[82%] animate-pop" />}
            </div>
            );
          })}
        </div>
      </div>

      <ul className="flex max-w-full flex-wrap justify-center gap-x-2 gap-y-3">
        {players.map((p, i) => {
          const on = i === lit;
          return (
            <li
              key={p.seat}
              className={`cut w-[calc(var(--u)*8.2)] px-1 pb-1 pt-2 text-center transition-[opacity,transform] duration-100 [--depth:0px] ${
                on
                  ? `scale-115 text-ink ${done ? '[--fill:var(--color-azure)] text-white' : ''}`
                  : `opacity-45 [--fill:transparent] [--shade:transparent] ${done ? 'opacity-25' : ''}`
              }`}
            >
              <Character index={p.character} mood={on && done ? 'happy' : 'idle'} className={`mx-auto w-[78%] ${on && done ? 'animate-hop' : ''}`} />
              <p className="truncate pt-1 text-sm font-bold">{p.name}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
