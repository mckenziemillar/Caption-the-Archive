import { useState } from 'react';
import Character from './Character';
import { Button, ErrorText } from './ui';

// 5 votes to spread around or pile onto one. Used for the photo vote and the
// final caption vote. Every tap is saved on the server, so nothing is lost if
// time runs out.
//   box:   { id, votesEach, votes, sent }
//   items: [{ id, number, text }] or [{ id, number, photo }]
//   mine:  ids of the items that belong to this player
export default function SpreadVote({ box, items, mine, event, what, send, character }) {
  const [votes, setVotes] = useState(box.votes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const left = box.votesEach - Object.values(votes).reduce((sum, n) => sum + n, 0);
  const photos = what === 'photo';

  function change(id, by) {
    const next = { ...votes, [id]: (votes[id] ?? 0) + by };
    setVotes(next);
    send(event, { matchupId: box.id, votes: next, send: false });
  }

  async function submit() {
    setBusy(true);
    const { error } = await send(event, { matchupId: box.id, votes, send: true });
    setError(error);
    setBusy(false);
  }

  if (box.sent) {
    return (
      <div className="my-auto py-6 text-center">
        <Character index={character} mood="happy" className="mx-auto w-48 animate-hop" />
        <h1 className="shout mt-6 text-4xl">Votes are in</h1>
        <p className="mt-3 text-lg">Waiting for everyone else.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <h1 className="shout text-center text-3xl">
        {photos ? 'Favorite photo' : `You get ${box.votesEach} votes`}
      </h1>
      <p className="mt-2 text-balance text-center">
        {photos ? `${box.votesEach} votes to give. ` : ''}Spread them out, or pile them all on one.
      </p>
      <ul className={`mt-5 pb-6 ${photos ? 'grid grid-cols-2 gap-4' : 'space-y-5'}`}>
        {items.map((item) => {
          const count = votes[item.id] ?? 0;
          const own = mine.includes(item.id);
          return (
            <li key={item.id} className={`cut text-ink ${photos ? 'p-2' : 'p-4'} ${item.number % 2 ? '' : 'cut-3'} ${own ? '[--fill:#b9b9b9]' : ''}`}>
              {photos ? (
                <div className="relative">
                  <img src={item.photo} alt={`Photo ${item.number}`} className={`aspect-[4/3] w-full bg-ink object-cover ${own ? 'opacity-50' : ''}`} />
                  <span className="absolute left-1 top-1 bg-white px-2 pt-1 font-display text-lg leading-none">{item.number}</span>
                </div>
              ) : (
                <p className="flex gap-3 text-lg font-bold leading-tight">
                  <span className="shrink-0 font-display text-xl leading-none">{item.number}</span>
                  <span className="min-w-0 [overflow-wrap:anywhere]">{item.text}</span>
                </p>
              )}
              {own ? <p className="mt-2 text-right text-sm">This one's yours</p> : (
                <div className={`mt-2 flex items-center gap-3 ${photos ? 'justify-between' : 'justify-end'}`}>
                  <button
                    type="button" onClick={() => change(item.id, -1)} disabled={busy || count === 0}
                    aria-label={`Take a vote away from ${what} ${item.number}`}
                    className="size-12 shrink-0 bg-ink pt-1 font-display text-2xl leading-none text-white focus-visible:outline-azure disabled:opacity-20"
                  >
                    −
                  </button>
                  <span className={`w-9 pt-1 text-center font-display text-2xl leading-none ${count ? 'text-azure' : 'text-ink/40'}`} aria-live="polite">{count}</span>
                  <button
                    type="button" onClick={() => change(item.id, 1)} disabled={busy || left === 0}
                    aria-label={`Give a vote to ${what} ${item.number}`}
                    className="size-12 shrink-0 bg-leaf pt-1 font-display text-2xl leading-none text-white focus-visible:outline-azure disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="sticky bottom-0 z-10 -mx-5 -mb-7 mt-auto space-y-2 bg-ink px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
        <ErrorText>{error}</ErrorText>
        <div className="flex items-center gap-4">
          <p className="shrink-0 pt-1 font-bold"><span className="font-display text-2xl">{left}</span> left</p>
          <Button tone="ocean" className="flex-1 [--shade:var(--color-ocean)]" disabled={busy || left === box.votesEach} onClick={submit}>
            {busy ? 'Sending…' : 'Send votes'}
          </Button>
        </div>
      </div>
    </div>
  );
}
