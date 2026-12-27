import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { clearSession, getSession } from '../session';
import { useGame } from '../useGame';
import { Button, ErrorText, Print, Timer } from '../components/ui';
import Character from '../components/Character';
import JoinForm from '../components/JoinForm';
import Logo from '../components/Logo';
import SpreadVote from '../components/SpreadVote';
import PhotoUpload from '../components/PhotoUpload';
import Backdrop from '../components/Backdrop';

const MAX_CAPTION = 120;

const ENDED = {
  kicked: 'The host removed you from this game.',
  'room-not-found': 'That game has ended. Check the TV for a new code.',
  'player-not-found': "You're not in this game anymore. Join again if it hasn't started.",
};

export default function Play() {
  const roomCode = useParams().roomCode.toUpperCase();
  const [session, setSession] = useState(() => {
    const saved = getSession();
    return saved?.roomCode === roomCode ? saved : null;
  });
  const [notice, setNotice] = useState(null);

  function leave(reason) {
    clearSession();
    setNotice(ENDED[reason]);
    setSession(null);
  }

  if (!session) {
    return (
      <div className="scene min-h-dvh">
        <Backdrop className="!fixed" bubbles={20} />
        <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 px-5 py-6">
          <h1><Logo className="mx-auto w-full max-w-72" /></h1>
          <JoinForm key={roomCode} roomCode={roomCode} notice={notice} onJoined={setSession} />
        </main>
      </div>
    );
  }
  return <Controller key={session.playerId} session={session} onEnded={leave} />;
}

// The phone turns the same color as the TV, so a glance tells you what's going on.
const SKY = {
  LOBBY: 'forest',
  UPLOAD: 'forest',
  WRITING: 'ocean',
  PHOTO_VOTING: 'forest',
  PHOTO_REVEAL: 'forest',
  FINAL_ROLL: 'ink',
  FINAL_PICK: 'ink',
  FINAL_WRITING: 'ocean',
  FINAL_VOTING: 'forest',
  FINAL_REVEAL: 'forest',
  GAME_OVER: 'ocean',
};

const TIMED = ['UPLOAD', 'WRITING', 'VOTING', 'PHOTO_VOTING', 'FINAL_PICK', 'FINAL_WRITING', 'FINAL_VOTING'];

function Controller({ session, onEnded }) {
  const { roomCode, playerId } = session;
  const { state, online, ended, send } = useGame({ roomCode, playerId });

  useEffect(() => {
    if (ended) onEnded(ended);
  }, [ended]);

  if (!state) return <main className="grid min-h-dvh place-content-center text-xl">Connecting…</main>;

  return (
    <div className="scene flex min-h-dvh flex-col">
      <Backdrop className="!fixed" bubbles={20} sky={SKY[state.phase]} />
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 bg-ink px-4">
        <Character index={state.character} className="h-11" />
        <span className="min-w-0 truncate pt-1 font-bold">{state.name}</span>
        <span className="ml-auto shrink-0 pt-1 tabular-nums">
          {state.phase === 'LOBBY' ? `Room ${state.roomCode}` : `${state.score.toLocaleString()} pts`}
        </span>
        {TIMED.includes(state.phase) && <Timer deadline={state.deadline} light className="text-xl" />}
      </header>
      {!online && <p role="status" className="bg-white px-4 pb-1 pt-2 text-center font-bold text-ink">Reconnecting…</p>}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-5">
        <Phase state={state} send={send} session={session} />
      </main>
    </div>
  );
}

function Phase({ state, send, session }) {
  const { phase, prompt, matchup, picker, character } = state;
  if (phase === 'LOBBY' || phase === 'UPLOAD') return <PhotoUpload state={state} session={session} />;
  if (phase === 'FINAL_ROLL') {
    return <Message character={character} mood="busy" title="Rolling the dice…">It's a tie, so the dice decide who picks the final photo.</Message>;
  }
  if (phase === 'FINAL_PICK') {
    if (state.isPicker) return <PhotoUpload state={state} session={session} onConfirm={() => send('final:photo')} />;
    return <Message character={picker.character} mood="busy" title="Final round">{state.pickedBy === 'vote' ? `${picker.name}'s photo won the vote` : `The dice picked ${picker.name}`}, so they're choosing the photo. Everyone captions it.</Message>;
  }
  if (phase === 'PHOTO_VOTING') {
    const box = state.photoVote;
    return <SpreadVote key={box.photos.length} box={box} items={box.photos} mine={box.mine} event="photo:vote" what="photo" send={send} character={character} />;
  }
  if (phase === 'PHOTO_REVEAL') return <PhotoResult photoVote={state.photoVote} character={character} name={state.name} />;
  if (phase === 'FINAL_VOTING') {
    const box = state.final;
    return <SpreadVote key={box.captions.length} box={box} items={box.captions} mine={[box.mine]} event="final:vote" what="caption" send={send} character={character} />;
  }
  if (phase === 'FINAL_REVEAL') return <FinalResult final={state.final} character={character} />;
  if (phase === 'WRITING' || phase === 'FINAL_WRITING') {
    if (prompt) return <WriteCaption key={prompt.matchupId} prompt={prompt} send={send} isFinal={phase === 'FINAL_WRITING'} />;
    return state.hasAssignment
      ? <Message character={character} mood="happy" title="All done">Waiting for the slow ones.</Message>
      : <Message character={character} mood="asleep" title="Sit this one out">There weren't enough photos to go around. You'll vote soon.</Message>;
  }
  if (phase === 'VOTING') {
    if (matchup.mine) {
      return <Message character={character} mood="busy" title="Waiting for votes…">One of these is yours. Keep a straight face.</Message>;
    }
    return <Vote key={matchup.id} matchup={matchup} send={send} />;
  }
  if (phase === 'MATCHUP_REVEAL') return <Reveal matchup={matchup} character={character} name={state.name} />;
  return <Standing state={state} final={phase === 'GAME_OVER'} />;
}

function Message({ character, mood, title, children }) {
  return (
    <div className="my-auto py-6 text-center">
      <Character index={character} mood={mood} className={`mx-auto w-48 ${mood === 'happy' ? 'animate-hop' : ''}`} />
      <h1 className={`shout mt-6 [overflow-wrap:anywhere] ${title.length > 12 && !title.includes('…') ? 'text-2xl' : 'text-4xl'}`}>{title}</h1>
      <p className="mx-auto mt-3 max-w-xs text-balance text-lg">{children}</p>
    </div>
  );
}

function WriteCaption({ prompt, send, isFinal }) {
  const { matchupId } = prompt;
  const [text, setText] = useState(prompt.draft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const draftTimer = useRef(null);

  useEffect(() => () => clearTimeout(draftTimer.current), []);

  function change(e) {
    const value = e.target.value.replace(/\n/g, ' ');
    setText(value);
    clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => send('caption:draft', { matchupId, text: value }), 300);
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    clearTimeout(draftTimer.current);
    const { error } = await send('caption:submit', { matchupId, text });
    if (error) {
      setError(error);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <div className="mx-auto animate-drop">
        <Print src={prompt.photo} className="rotate-1 text-sm" imgClass="max-h-[36dvh] max-w-full" />
      </div>
      <div className="mt-2">
        <div className="flex items-baseline justify-between">
          <label htmlFor="caption" className="font-bold">
            {isFinal ? 'Final round: your caption' : prompt.total > 1 ? `Caption ${prompt.number} of ${prompt.total}` : 'Your caption'}
          </label>
          <span className="tabular-nums">{text.length}/{MAX_CAPTION}</span>
        </div>
        <textarea
          id="caption" rows={3} maxLength={MAX_CAPTION} value={text} onChange={change} disabled={busy}
          enterKeyHint="done"
          className="mt-1 block w-full resize-none border-4 border-ink bg-white p-3 text-xl font-bold leading-tight text-ink"
        />
        <p className="mt-2 text-sm">Whatever you've typed counts when time runs out.</p>
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" tone="green" className="mt-auto w-full" disabled={busy || !text.trim()}>
        {busy ? 'Sending…' : 'Send it'}
      </Button>
    </form>
  );
}

function Vote({ matchup, send }) {
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState(null);
  const choice = matchup.myVote ?? picked;

  async function vote(label) {
    if (choice) return;
    setPicked(label);
    setError(null);
    const { error } = await send('vote', { matchupId: matchup.id, choice: label });
    if (error) {
      setError(error);
      setPicked(null);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <h1 className="shout text-center text-2xl">{choice ? `You picked ${choice}` : 'Which one wins?'}</h1>
      <ErrorText>{error}</ErrorText>
      {matchup.captions.map((c) => (
        <button
          key={c.label} type="button" disabled={Boolean(choice)} onClick={() => vote(c.label)}
          aria-label={`Caption ${c.label}: ${c.text}`}
          className={`cut pressable flex min-h-40 flex-1 flex-col justify-center gap-2 px-6 py-4 text-left text-white [--depth:0.5em] ${
            c.label === 'A'
              ? 'animate-from-left [--fill:var(--color-leaf)]'
              : 'cut-3 animate-from-right [--fill:var(--color-azure)]'
          } ${choice && choice !== c.label ? 'opacity-30' : ''}`}
        >
          <span className="font-display text-3xl leading-none">{c.label}</span>
          <span className={`font-bold leading-tight [overflow-wrap:anywhere] ${c.text.length > 70 ? 'text-base' : 'text-xl'}`}>{c.text}</span>
        </button>
      ))}
    </div>
  );
}

function Reveal({ matchup, character, name }) {
  const { captions, mine, myVote, walkover } = matchup;
  const own = captions.find((c) => c.label === mine);
  if (own) {
    if (own.missing) {
      return <Message character={character} mood="sad" title="+0">You didn't send a caption, so your opponent takes it.</Message>;
    }
    return (
      <Message character={character} mood={own.votes === 0 && !walkover ? 'sad' : 'happy'} title={`+${own.points.toLocaleString()}`}>
        {walkover ? 'Your opponent sent nothing. You win by default.'
          : own.sweep ? 'Clean sweep. Every vote, plus a 250 point bonus.'
          : `You got ${own.votes} ${own.votes === 1 ? 'vote' : 'votes'}.`}
      </Message>
    );
  }
  if (matchup.owner?.name === name) {
    return <Message character={character} mood="happy" title="Your photo">Now everyone knows it was you.</Message>;
  }
  const pick = captions.find((c) => c.label === myVote);
  const credit = matchup.owner ? ` Photo from ${matchup.owner.name}.` : '';
  return (
    <Message character={pick ? pick.character : character} mood={pick ? 'happy' : 'idle'} title={pick ? pick.author : 'Look at the TV'}>
      {pick ? `wrote the one you voted for.${credit}` : `See who wrote what.${credit}`}
    </Message>
  );
}

function PhotoResult({ photoVote, character, name }) {
  const { photos, tie } = photoVote;
  const [top] = photos;
  const earned = photos.filter((x) => x.owner === name).reduce((sum, x) => sum + x.points, 0);
  const tied = photos.filter((x) => x.votes === top.votes).map((x) => x.owner);
  if (tied.includes(name)) {
    return (
      <Message character={character} mood="happy" title={tie ? 'Tied for first' : 'Your photo won'}>
        {tie ? `+${earned.toLocaleString()}. The dice will decide who picks the final photo.` : `+${earned.toLocaleString()}. You pick the photo for the final round.`}
      </Message>
    );
  }
  return (
    <Message character={top.character} mood="happy" title={tie ? "It's a tie" : `${top.owner}'s photo won`}>
      {earned ? `Your photos got you +${earned.toLocaleString()}.` : 'Look at the TV.'}
    </Message>
  );
}

function FinalResult({ final, character }) {
  const own = final.captions.find((c) => c.id === final.mine);
  if (!own) return <Message character={character} mood="idle" title="Look at the TV">See who took the final round.</Message>;
  const place = final.captions.filter((c) => c.points > own.points).length + 1;
  return (
    <Message character={character} mood={own.votes === 0 ? 'sad' : 'happy'} title={`+${own.points.toLocaleString()}`}>
      {place === 1 ? 'Best caption of the final round.' : `You got ${own.votes} ${own.votes === 1 ? 'vote' : 'votes'}. Scores are coming up.`}
    </Message>
  );
}

function Standing({ state, final }) {
  const { rank, score, playerCount, character } = state;
  return (
    <div className="my-auto py-6 text-center">
      <Character index={character} mood={rank <= 3 ? 'happy' : final ? 'sad' : 'idle'} className={`mx-auto w-48 ${rank === 1 ? 'animate-hop' : ''}`} />
      <p className="shout mt-6 text-5xl tabular-nums">{score.toLocaleString()}</p>
      <h1 className="mt-4 font-sans text-xl font-bold">
        {final && rank === 1 ? 'You won the whole thing.' : `You're number ${rank} of ${playerCount}${final ? '.' : ' so far.'}`}
      </h1>
    </div>
  );
}
