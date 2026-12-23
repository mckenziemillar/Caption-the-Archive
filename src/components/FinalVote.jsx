import { useState } from 'react';
import Character from './Character';
import { Button, ErrorText } from './ui';

// Final round: 5 votes to spread around or pile onto one caption.
// Every tap is saved on the server, so nothing is lost if time runs out.
export default function FinalVote({ final, send, character }) {
  const [votes, setVotes] = useState(final.votes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const left = final.votesEach - Object.values(votes).reduce((sum, n) => sum + n, 0);

  function change(id, by) {
    const next = { ...votes, [id]: (votes[id] ?? 0) + by };
    setVotes(next);
    send('final:vote', { matchupId: final.id, votes: next, send: false });
  }

  async function submit() {
    setBusy(true);
    const { error } = await send('final:vote', { matchupId: final.id, votes, send: true });
    setError(error);
    setBusy(false);
  }

  if (final.sent) {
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
      <h1 className="shout text-center text-3xl">You get {final.votesEach} votes</h1>
      <p className="mt-2 text-balance text-center">Spread them out, or pile them all on one.</p>
      <ul className="mt-5 space-y-5 pb-6">
        {final.captions.map((c) => {
          const count = votes[c.id] ?? 0;
          const mine = c.id === final.mine;
          return (
            <li key={c.id} className={`cut p-4 text-ink ${c.number % 2 ? '' : 'cut-3'} ${mine ? '[--fill:#b9b9b9]' : ''}`}>
              <p className="flex gap-3 text-lg font-bold leading-tight">
                <span className="shrink-0 font-display text-xl leading-none">{c.number}</span>
                <span className="min-w-0 [overflow-wrap:anywhere]">{c.text}</span>
              </p>
              {mine ? <p className="mt-2 text-right text-sm">This one's yours</p> : (
                <div className="mt-2 flex items-center justify-end gap-3">
                  <button
                    type="button" onClick={() => change(c.id, -1)} disabled={busy || count === 0}
                    aria-label={`Take a vote away from caption ${c.number}`}
                    className="size-12 bg-ink pt-1 font-display text-2xl leading-none text-white focus-visible:outline-wine disabled:opacity-20"
                  >
                    −
                  </button>
                  <span className={`w-9 pt-1 text-center font-display text-2xl leading-none ${count ? 'text-wine' : 'text-ink/40'}`} aria-live="polite">{count}</span>
                  <button
                    type="button" onClick={() => change(c.id, 1)} disabled={busy || left === 0}
                    aria-label={`Give a vote to caption ${c.number}`}
                    className="size-12 bg-leaf pt-1 font-display text-2xl leading-none text-white focus-visible:outline-wine disabled:opacity-30"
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
          <Button tone="maroon" className="flex-1 [--shade:var(--color-maroon)]" disabled={busy || left === final.votesEach} onClick={submit}>
            {busy ? 'Sending…' : 'Send votes'}
          </Button>
        </div>
      </div>
    </div>
  );
}
