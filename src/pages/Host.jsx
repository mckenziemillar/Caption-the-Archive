import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { getHostKey } from '../session';
import { useGame } from '../useGame';
import { Badge, Note, Print, Timer } from '../components/ui';
import Character, { MysterySack } from '../components/Character';
import HostToolbar from '../components/HostToolbar';
import Logo from '../components/Logo';
import Backdrop from '../components/Backdrop';
import DiceRoll from '../components/DiceRoll';

// screen, sky color, how far the hills drop out of the way
const SCREENS = {
  LOBBY: [Lobby, 'forest', '0%'],
  UPLOAD: [NewPhotos, 'forest', '0%'],
  WRITING: [Writing, 'ocean', '18%'],
  VOTING: [Matchup, 'split', '40%'],
  MATCHUP_REVEAL: [Matchup, 'split', '40%'],
  LEADERBOARD: [Leaderboard, 'ink', '75%'],
  PHOTO_VOTING: [PhotoVoting, 'forest', '75%'],
  PHOTO_REVEAL: [PhotoReveal, 'forest', '75%'],
  FINAL_ROLL: [DiceRoll, 'ink', '75%'],
  FINAL_PICK: [FinalPick, 'ink', '10%'],
  FINAL_WRITING: [FinalWriting, 'ocean', '18%'],
  FINAL_VOTING: [FinalVoting, 'forest', '75%'],
  FINAL_REVEAL: [FinalReveal, 'forest', '75%'],
  GAME_OVER: [GameOver, 'ocean', '0%'],
};

export default function Host() {
  const roomCode = useParams().roomCode.toUpperCase();
  const { state, online, ended, send } = useGame({ role: 'host', roomCode, hostKey: getHostKey(roomCode) });

  if (ended) {
    return (
      <main className="stage scene grid min-h-dvh place-content-center justify-items-center gap-8 text-center">
        <Backdrop sky="ocean" />
        <Character index={17} mood="asleep" className="w-60" />
        <h1 className="shout text-4xl">Room {roomCode} is closed</h1>
        <Link to="/" className="cut pressable px-8 pb-3 pt-4 font-display text-2xl text-ink">Start a new game</Link>
      </main>
    );
  }
  if (!state) return <main className="stage grid min-h-dvh place-content-center text-2xl">Opening room…</main>;

  const [Screen, sky, sink] = SCREENS[state.phase];
  return (
    <div className="stage flex h-dvh flex-col">
      <main className="scene min-h-0 flex-1">
        <Backdrop sky={sky} sink={sink} />
        {sink === '75%' && <GrassBank className="-z-[1] h-9" />}
        <Screen state={state} />
      </main>
      <HostToolbar state={state} online={online} send={send} />
    </div>
  );
}

// Phones can't open "localhost", so swap in this computer's Wi-Fi address.
function useJoinOrigin() {
  const [origin, setOrigin] = useState(location.origin);
  useEffect(() => {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) return;
    fetch('/api/lan').then((r) => r.json()).then(({ ip }) => {
      if (ip) setOrigin(`${location.protocol}//${ip}${location.port && `:${location.port}`}`);
    }).catch(() => {});
  }, []);
  return origin;
}

// ---- lobby ----

function Lobby({ state }) {
  const origin = useJoinOrigin();
  const [qr, setQr] = useState(null);
  useEffect(() => {
    QRCode.toDataURL(`${origin}/play/${state.roomCode}`, { width: 640, margin: 1, color: { dark: '#0a0a0a', light: '#ffffff' } })
      .then(setQr);
  }, [origin, state.roomCode]);

  const { players, photoCount, maxPlayers } = state;
  return (
    <div className="mx-auto grid h-full max-w-[calc(var(--u)*100)] grid-cols-[34%_1fr] gap-12 px-12 py-6">
      <div className="flex min-h-0 flex-col items-center justify-center gap-5">
        <h1><Logo className="w-88" /></h1>
        <div className="cut cut-2 -rotate-1 px-8 pb-5 pt-7 text-center text-ink">
          {qr && <img src={qr} alt={`QR code to join room ${state.roomCode}`} className="mx-auto size-68" />}
          <p className="mt-1 text-base font-bold">Scan, or go to {origin.replace(/^https?:\/\//, '')}</p>
        </div>
        <div className="flex gap-2 text-4xl" aria-label={`Room code ${state.roomCode}`}>
          {[...state.roomCode].map((letter, i) => (
            <span key={i} className={`cut grid size-[1.45em] place-content-center pt-[0.1em] font-display leading-none [--depth:0px] [--skew:0.12em] [--fill:var(--color-ink)] ${['-rotate-3', 'rotate-2 cut-2', '-rotate-1 cut-3', 'rotate-3'][i]}`}>
              {letter}
            </span>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-col justify-center">
        <div className="mb-3 flex items-baseline justify-between">
          <p className="shout text-3xl">{players.length}/{maxPlayers} players</p>
          <p className="shout text-3xl">{photoCount} {photoCount === 1 ? 'photo' : 'photos'}</p>
        </div>
        <Shelves players={players} />
        <Note className="mx-auto mt-5 text-lg">
          {players.length === 0
            ? 'Join on your phone, then add a photo from your camera roll.'
            : players.length > photoCount
              ? 'Anyone still asleep needs to send a photo.'
              : 'Everyone is awake. Ready when you are.'}
        </Note>
      </div>
    </div>
  );
}

// Round 2: same shelves, everyone back to sleep until they send another photo.
function NewPhotos({ state }) {
  const { players, photoCount } = state;
  return (
    <div className="mx-auto flex h-full max-w-[calc(var(--u)*78)] flex-col justify-center">
      <div className="mb-3 flex items-center justify-between gap-8">
        <div>
          <h1 className="shout text-4xl">Round 2</h1>
          <p className="shout mt-1 text-2xl">Send a new photo from your phone</p>
        </div>
        <Timer deadline={state.deadline} className="rotate-2 text-[calc(var(--u)*6)]" />
      </div>
      <Shelves players={players} />
      <Note className="mx-auto mt-5 text-lg">{photoCount}/{players.length} photos in</Note>
    </div>
  );
}

// Players stand on grassy shelves, asleep until their photo arrives.
function Shelves({ players }) {
  const [rows, size] = players.length <= 10 ? [2, 'h-56'] : players.length <= 15 ? [3, 'h-35'] : [4, 'h-24'];
  const seats = [...players].sort((a, b) => a.seat - b.seat);
  return (
    <div className="border-x-[calc(var(--u)*0.7)] border-ink bg-forest">
      {Array.from({ length: rows }, (_, row) => (
        <ul key={row} className="grid grid-cols-5">
          {Array.from({ length: 5 }, (_, col) => {
            const p = seats[row * 5 + col];
            return (
              <li key={p?.seat ?? `empty-${col}`} className="min-w-0">
                <div className={`flex items-end justify-center ${size}`}>
                  {p && (
                    <Character
                      index={p.character} mood={p.hasPhoto ? 'idle' : 'asleep'}
                      className={`h-[88%] animate-drop ${p.connected ? '' : 'opacity-40'}`}
                    />
                  )}
                </div>
                <div className="relative grid h-10 place-items-center bg-ink px-1 pt-1">
                  <GrassEdge flip={(row + col) % 2} />
                  {p && (
                    <span className={`max-w-full truncate px-2 pt-0.5 font-bold leading-tight ${p.name.length > 12 ? 'text-sm' : 'text-base'} ${p.hasPhoto ? 'bg-white text-ink' : 'text-white'}`}>
                      {p.name}{!p.connected && ' (away)'}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ))}
    </div>
  );
}

function GrassBank({ className }) {
  return (
    <svg viewBox="0 0 1600 90" preserveAspectRatio="none" className={`absolute inset-x-0 bottom-0 w-full ${className}`} aria-hidden="true">
      <path d="M0 34Q120 8 260 30T560 22T860 34T1180 18T1600 30V90H0Z" fill="#bfe8d2" />
      <path d="M0 64Q200 44 420 62T900 60T1600 58V90H0Z" fill="#8fd6b0" />
    </svg>
  );
}

// A strip of grass along the top of a shelf.
function GrassEdge({ flip }) {
  return (
    <svg viewBox="0 0 200 22" preserveAspectRatio="none" className={`absolute inset-x-0 -top-1 h-4 w-full ${flip ? '-scale-x-100' : ''}`} aria-hidden="true">
      <path d="M0 4Q50 -3 100 3T200 4V11Q186 11 178 17T158 11T128 13T104 20T82 12T50 11T28 18T0 11Z" fill="#8fd6b0" />
    </svg>
  );
}

// ---- writing ----

function Writing({ state }) {
  const { finished, total } = state.writing;
  return (
    <div className="flex h-full flex-col items-center justify-between overflow-hidden pt-8">
      <h1 className="shout text-[calc(var(--u)*6)]">Write something funny</h1>
      <Timer deadline={state.deadline} className="-rotate-2 text-[calc(var(--u)*13)]" />
      <Note className="font-display text-3xl leading-none">{finished}/{total} players finished</Note>
      <Crowd players={state.players} />
    </div>
  );
}

// The final round shows the photo too, since it's the same one for everybody.
function FinalWriting({ state }) {
  const { finished, total } = state.writing;
  return (
    <div className="flex h-full flex-col items-center justify-between overflow-hidden pt-8">
      <div className="flex min-h-0 items-center gap-16">
        <div className="animate-drop text-lg">
          <Print src={state.finalPhoto} className="-rotate-2" imgClass="max-h-[calc(var(--u)*31)] max-w-[calc(var(--u)*42)]" />
        </div>
        <div className="space-y-6">
          <h1 className="shout text-[calc(var(--u)*5.5)]">One photo,<br />every caption</h1>
          <Timer deadline={state.deadline} className="w-fit -rotate-2 text-[calc(var(--u)*9)]" />
          <p className="shout text-2xl">{finished}/{total} players finished</p>
        </div>
      </div>
      <Crowd players={state.players} />
    </div>
  );
}

// Everyone works behind a grassy bank along the bottom. Finishing makes you jump up.
function Crowd({ players }) {
  const seats = [...players].sort((a, b) => a.seat - b.seat);
  return (
    <div className="relative w-full">
      <ul className="flex w-full items-end justify-center px-6">
        {seats.map((p, i) => (
          <li
            key={p.seat}
            className={`w-60 min-w-0 shrink transition-transform duration-500 ease-[cubic-bezier(0.2,1.6,0.4,1)] ${
              p.done ? '-translate-y-12' : i % 2 ? 'translate-y-[22%]' : 'translate-y-[12%]'
            }`}
          >
            <Character index={p.character} mood={p.done ? 'happy' : 'busy'} className="-ml-[15%] w-[130%] max-w-none" />
          </li>
        ))}
      </ul>
      <GrassBank className="h-14" />
    </div>
  );
}

// ---- voting and reveal ----

// Both phases share this layout so nothing moves when the answer comes out.
function Matchup({ state }) {
  const { matchup, voting } = state;
  const [a, b] = matchup.captions;
  return (
    <>
      <div className="mx-auto flex h-full max-w-[calc(var(--u)*100)] flex-col px-10 pb-6 pt-5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center">
          <p className="text-xl font-bold">Round {state.round}, photo {matchup.number} of {matchup.total}</p>
          <h1 className="shout text-3xl">
            {voting ? 'Which one wins?' : matchup.walkover ? 'Wins by default' : 'The votes are in'}
          </h1>
          <div className="flex items-center gap-5 justify-self-end">
            {voting && <p className="text-xl font-bold">{voting.cast}/{voting.total} votes in</p>}
            <Timer deadline={state.deadline} urgent={Boolean(voting)} className="text-3xl" />
          </div>
        </div>
        <div key={matchup.id} className="grid min-h-0 flex-1 grid-cols-[1fr_auto_1fr] gap-8">
          <Side caption={a} other={b} enter="animate-from-left" />
          <div className="relative animate-drop self-center text-lg">
            <Print src={matchup.photo} className="-rotate-1" imgClass="max-h-[calc(var(--u)*38)] max-w-[calc(var(--u)*38)]" />
            {matchup.owner && <PhotoCredit owner={matchup.owner} />}
          </div>
          <Side caption={b} other={a} enter="animate-from-right" />
        </div>
      </div>
    </>
  );
}

function Side({ caption, other, enter }) {
  const revealed = caption.author !== undefined;
  const lost = revealed && caption.points < other.points;
  const won = revealed && caption.points > other.points;
  const size = caption.text.length > 80 ? 'text-xl' : caption.text.length > 40 ? 'text-2xl' : 'text-3xl';
  return (
    <section className="flex min-w-0 flex-col justify-center">
      <div className={enter}>
        <div className={`relative ${won ? '-rotate-1' : ''}`}>
          <Badge label={caption.label} className="absolute -left-5 -top-16 z-10 text-3xl" />
          <blockquote className={`cut ${caption.label === 'A' ? '' : 'cut-3'} px-8 pb-8 pt-11 font-extrabold leading-[1.15] text-ink [overflow-wrap:anywhere] [--depth:calc(var(--u)*0.6)] ${size} ${lost ? '[--fill:#b9b9b9]' : ''}`}>
            {caption.text}
          </blockquote>
          <svg viewBox="0 0 40 30" className="absolute left-16 top-[calc(100%-1px)] w-11" aria-hidden="true">
            <path d="M0 6L34 6L10 36Z" fill="#0b1626" />
            <path d="M0 0L34 0L10 27Z" fill={lost ? '#b9b9b9' : '#fff'} />
          </svg>
          {caption.sweep && (
            <p className="absolute right-0 top-[calc(100%-var(--spacing)*5)] w-max -rotate-3 animate-stamp border-[calc(var(--u)*0.3)] border-ink bg-white px-3 pb-1 pt-2 font-display text-lg leading-none text-ink [animation-delay:500ms]">
              Clean sweep +250
            </p>
          )}
        </div>
        <div className="mt-11 flex min-h-44 items-center gap-5">
          {revealed ? (
            <>
              <Character index={caption.character} mood={won ? 'happy' : lost ? 'sad' : 'idle'} className={`w-40 shrink-0 ${won ? 'animate-hop' : 'animate-pop'}`} />
              <Result caption={caption} other={other} />
            </>
          ) : <MysterySack className="w-40 shrink-0" />}
        </div>
      </div>
    </section>
  );
}

function Result({ caption, other }) {
  const anyVotes = caption.votes + other.votes > 0;
  return (
    <div className="min-w-0 animate-pop">
      <p className={`truncate pt-1 font-extrabold ${caption.author.length > 11 ? 'text-base' : 'text-xl'}`}>{caption.author}</p>
      {anyVotes && <p className="shout text-4xl">{caption.percent}%</p>}
      <p className="cut cut-2 mt-3 w-fit px-3 pb-1 pt-2 font-display text-xl leading-none [--depth:0px] [--skew:0.15em] [--fill:var(--color-ink)]">
        +{caption.points.toLocaleString()}
      </p>
    </div>
  );
}

// Stamped onto the corner of the photo once the votes are in.
function PhotoCredit({ owner }) {
  return (
    <div className="absolute -bottom-7 -right-8 flex rotate-3 animate-stamp items-center gap-2 border-[calc(var(--u)*0.3)] border-ink bg-white py-1 pl-2 pr-4 text-ink [animation-delay:900ms]">
      <Character index={owner.character} mood="happy" className="h-[2.6em] shrink-0" />
      <p className="pt-1 leading-tight">
        <span className="block text-sm font-bold">Photo from</span>
        <span className="block max-w-[11em] truncate font-display text-xl">{owner.name}</span>
      </p>
    </div>
  );
}

// ---- leaderboard ----

function Leaderboard({ state }) {
  const top = state.players.slice(0, 5);
  const best = Math.max(top[0].score, 1);
  return (
    <div className="mx-auto flex h-full max-w-[calc(var(--u)*88)] flex-col justify-center gap-6">
      <div className="flex items-center justify-between">
        <h1 className="shout text-4xl">{state.roundOver ? `After round ${state.round}` : 'Top 5 so far'}</h1>
        {state.roundOver && (
          <p className="cut px-6 pb-2 pt-4 text-xl font-bold text-ink [--depth:0px]">
            {state.round === 1 ? 'Next: everyone sends a new photo' : 'Next: vote for your favorite photo'}
          </p>
        )}
      </div>
      <ol className="space-y-3">
        {top.map((p, i) => (
          <li key={p.seat} className="grid grid-cols-[8%_11%_26%_1fr] items-center text-2xl font-extrabold">
            <span className="font-display text-4xl">{p.rank}</span>
            <Character index={p.character} mood={i === 0 ? 'happy' : 'idle'} className="h-28" />
            <span className="truncate pt-1">{p.name}</span>
            <span className="flex items-center gap-4">
              <span
                className={`cut h-18 animate-from-left [--depth:0px] ${i % 2 ? 'cut-2 [--fill:var(--color-azure)]' : '[--fill:var(--color-leaf)]'}`}
                style={{ width: `${(78 * p.score) / best}%`, animationDelay: `${(top.length - i) * 120}ms` }}
              />
              <span className="pt-1 font-display text-3xl leading-none tabular-nums">{p.score.toLocaleString()}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---- round 3: one photo for everybody, 5 votes each ----

// ---- favorite photo vote ----

function PhotoVoting({ state }) {
  const { photoVote, voting } = state;
  const count = photoVote.photos.length;
  const columns = Math.min(8, Math.ceil(Math.sqrt(count * 1.9)));
  const rows = Math.ceil(count / columns);
  return (
    <div className="mx-auto flex h-full max-w-[calc(var(--u)*100)] flex-col px-10 pb-8 pt-5">
      <div className="flex items-center justify-between gap-6">
        <div>
          <h1 className="shout text-3xl">Vote for your favorite photo</h1>
          <p className="mt-1 text-xl font-bold">5 votes each, but not for your own. The winner picks the final photo.</p>
        </div>
        <div className="flex shrink-0 items-center gap-5">
          <p className="text-xl font-bold">{voting.cast}/{voting.total} voted</p>
          <Timer deadline={state.deadline} className="text-3xl" />
        </div>
      </div>
      <ol
        className="mt-5 grid min-h-0 flex-1 gap-4"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}
      >
        {photoVote.photos.map((x, i) => (
          <li key={x.id} className={`cut relative min-h-0 animate-pop p-[calc(var(--u)*0.5)] [--depth:calc(var(--u)*0.35)] ${i % 2 ? 'cut-3' : ''}`} style={{ animationDelay: `${i * 40}ms` }}>
            <img src={x.photo} alt={`Photo ${x.number}`} className="size-full bg-ink object-cover" />
            <span className="absolute left-0 top-0 bg-white px-[0.4em] pt-[0.2em] font-display text-xl leading-none text-ink">{x.number}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PhotoReveal({ state }) {
  const { photos, tie } = state.photoVote;
  const [top, ...rest] = photos;
  const tied = photos.filter((x) => x.votes === top.votes);
  return (
    <div className="mx-auto grid h-full max-w-[calc(var(--u)*100)] grid-cols-[48%_1fr] items-center gap-12 px-10 pb-10 pt-5">
      <div className="min-w-0">
        <h1 className="shout text-4xl">{tie ? `It's a ${tied.length}-way tie` : `${top.owner}'s photo wins`}</h1>
        <p className="mt-2 text-xl font-bold">
          {tie ? 'The dice will pick who chooses the final photo.' : `${top.owner} picks the photo for the final round.`}
        </p>
        <div className="relative mx-auto mt-6 w-fit animate-drop text-lg">
          <Print src={top.photo} className="-rotate-1" imgClass="max-h-[calc(var(--u)*24)] max-w-[calc(var(--u)*42)]" />
          <PhotoCredit owner={{ name: top.owner, character: top.character }} />
        </div>
        <Note className="mt-9 font-display text-2xl leading-none">{top.votes} {top.votes === 1 ? 'vote' : 'votes'}, +{top.points.toLocaleString()}</Note>
      </div>
      <ol className="grid min-w-0 content-center gap-2 text-lg">
        {rest.slice(0, 7).map((x, i) => (
          <li key={x.id} className="flex animate-from-right items-center gap-4 bg-ink px-3 py-2" style={{ animationDelay: `${i * 60}ms` }}>
            <img src={x.photo} alt="" className="aspect-[4/3] w-[calc(var(--u)*8)] shrink-0 bg-ink object-cover" />
            <Character index={x.character} className="h-[2.6em] shrink-0" />
            <p className="min-w-0 flex-1 truncate pt-1 font-extrabold">{x.owner}</p>
            <span className="shrink-0 pt-1 text-right font-display text-[1.3em] leading-none">
              {x.votes} {x.votes === 1 ? 'vote' : 'votes'}<br /><span className="text-[0.75em]">+{x.points.toLocaleString()}</span>
            </span>
          </li>
        ))}
        {rest.length > 7 && <li className="px-3 pt-1 font-bold">and {rest.length - 7} more</li>}
      </ol>
    </div>
  );
}

// ---- round 3 ----

function FinalPick({ state }) {
  const { picker } = state;
  return (
    <div className="mx-auto flex h-full max-w-[calc(var(--u)*92)] items-center justify-center gap-14">
      <Character index={picker.character} mood="happy" className="w-100 shrink-0 animate-drop" />
      <div className="min-w-0">
        <p className="shout text-3xl">Final round</p>
        <h1 className="shout mt-3 text-[calc(var(--u)*6)]">{picker.name} is picking the photo</h1>
        <p className="mt-5 text-2xl font-bold leading-tight">{state.pickedBy === 'vote' ? 'Their photo won the vote.' : 'The dice chose them.'} Everyone captions it, then you each get 5 votes to hand out.</p>
        <Timer deadline={state.deadline} light urgent={false} className="mt-7 w-fit -rotate-2 text-5xl" />
      </div>
    </div>
  );
}

function FinalVoting({ state }) {
  const { final, voting } = state;
  const many = final.captions.length;
  const letters = final.captions.reduce((sum, c) => sum + c.text.length, 0);
  const columns = many <= 6 ? 'grid-cols-1' : many <= 12 ? 'grid-cols-2' : 'grid-cols-3';
  // Shrink to fit: phones show the same captions, so nobody is stuck squinting.
  const size = letters > 1500 ? 'text-[calc(var(--u)*0.95)]'
    : letters > 900 ? 'text-[calc(var(--u)*1.15)]'
    : many > 12 ? 'text-base' : many > 6 ? 'text-lg' : 'text-xl';
  return (
    <div className="mx-auto flex h-full max-w-[calc(var(--u)*100)] flex-col px-10 pb-5 pt-5">
      <div className="flex items-center justify-between gap-6">
        <h1 className="shout text-3xl">Everyone gets 5 votes</h1>
        <div className="flex shrink-0 items-center gap-5">
          <p className="text-xl font-bold">{voting.cast}/{voting.total} voted</p>
          <Timer deadline={state.deadline} className="text-3xl" />
        </div>
      </div>
      <div className="mt-3 flex min-h-0 flex-1 items-center gap-9">
        <div className="shrink-0 animate-drop text-lg">
          <Print src={final.photo} className="-rotate-1" imgClass={`max-h-[calc(var(--u)*40)] ${many > 12 ? 'max-w-[calc(var(--u)*28)]' : 'max-w-[calc(var(--u)*38)]'}`} />
        </div>
        <ol className={`grid min-w-0 flex-1 gap-x-4 gap-y-3 ${columns}`}>
          {final.captions.map((c, i) => (
            <li key={c.id} className={`cut ${i % 2 ? 'cut-3' : ''} flex animate-pop items-center gap-3 px-4 pb-2 pt-3 font-extrabold leading-[1.1] text-ink [--depth:calc(var(--u)*0.35)] ${size}`} style={{ animationDelay: `${i * 60}ms` }}>
              <span className={`shrink-0 font-display text-[1.4em] leading-none ${i % 2 ? 'text-leaf' : 'text-azure'}`}>{c.number}</span>
              <span className="min-w-0 [overflow-wrap:anywhere]">{c.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function FinalReveal({ state }) {
  const { photo, captions } = state.final;
  const [best, ...rest] = captions;
  return (
    <div className="mx-auto grid h-full max-w-[calc(var(--u)*100)] grid-cols-[42%_1fr] items-center gap-12 px-10 py-5">
      <div className="min-w-0">
        <div className="relative mx-auto w-fit animate-drop text-lg">
          <Print src={photo} className="-rotate-1" imgClass="max-h-[calc(var(--u)*22)] max-w-[calc(var(--u)*38)]" />
          {state.final.owner && <PhotoCredit owner={state.final.owner} />}
        </div>
        <blockquote className="cut relative mt-10 px-7 pb-5 pt-7 text-xl font-extrabold leading-[1.15] text-ink [overflow-wrap:anywhere]">{best.text}</blockquote>
        <div className="mt-4 flex items-center gap-5">
          <Character index={best.character} mood="happy" className="w-32 shrink-0 animate-hop" />
          <div className="min-w-0">
            <p className="truncate pt-1 text-2xl font-extrabold">{best.author}</p>
            <Note className="font-display text-2xl leading-none">{best.votes} {best.votes === 1 ? 'vote' : 'votes'}, +{best.points.toLocaleString()}</Note>
          </div>
        </div>
      </div>
      <ol className={`grid min-w-0 content-center gap-2 ${rest.length > 9 ? 'grid-cols-2 gap-x-4 gap-y-1.5 text-[calc(var(--u)*1.15)]' : 'text-lg'}`}>
        {rest.map((c, i) => (
          <li key={c.id} className="flex animate-from-right items-center gap-3 bg-ink px-3 py-1" style={{ animationDelay: `${i * 50}ms` }}>
            <Character index={c.character} className="h-[3em] shrink-0" />
            <div className="min-w-0 flex-1 pt-1 leading-tight">
              <p className="font-extrabold">{c.author}</p>
              <p className={`text-[0.85em] ${rest.length > 16 ? 'line-clamp-1' : 'line-clamp-2'}`}>{c.text}</p>
            </div>
            <span className="shrink-0 pt-1 font-display text-[1.5em]">+{c.points.toLocaleString()}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---- game over ----

function GameOver({ state }) {
  const { players, gallery } = state;
  const [first, second, third] = players;
  return (
    <div className="relative h-full overflow-y-auto overflow-x-clip">
      <Confetti />
      <section className="relative flex h-[calc(100%-var(--u)*7.5)] flex-col items-center">
        <h1 className="shout pb-1 pt-6 text-4xl">{!first ? 'Game over' : second?.rank === 1 ? "It's a tie" : `${first.name} wins`}</h1>
        <div className="mt-auto grid w-full max-w-[calc(var(--u)*74)] grid-cols-3 items-end gap-3">
          <Podium player={second} height="h-34" size="w-48" mood="idle" delay="300ms" edge="cut-3 [--fill:var(--color-leaf)]" />
          <Podium player={first} height="h-52" size="w-56" mood="happy" delay="900ms" edge="[--fill:var(--color-azure)]" />
          <Podium player={third} height="h-24" size="w-44" mood="idle" delay="0ms" edge="cut-2 [--fill:var(--color-leaf)]" />
        </div>
      </section>
      <div className="relative bg-ink px-12 pb-16 pt-8">
        <section className="mx-auto max-w-[calc(var(--u)*80)]">
          <h2 className="text-3xl">Full rankings</h2>
          <ol className="mt-4 columns-2 gap-x-16 text-lg">
            {players.map((p) => (
              <li key={p.seat} className="grid break-inside-avoid grid-cols-[2em_3em_1fr_auto] items-center py-1">
                <span className="pt-1 font-display">{p.rank}</span>
                <Character index={p.character} className="h-12" />
                <span className="truncate pt-1 font-bold">{p.name}</span>
                <span className="pt-1 font-display tabular-nums">{p.score.toLocaleString()}</span>
              </li>
            ))}
          </ol>
        </section>
        {gallery.length > 0 && (
          <section className="mt-16">
            <h2 className="text-3xl">Into the archive</h2>
            <ul className="mt-6 grid grid-cols-4 items-start gap-x-7 gap-y-10">
              {gallery.map((g, i) => (
                <li key={g.id} className={`${['-rotate-1', 'rotate-1', 'rotate-[0.4deg]'][i % 3]}`}>
                  <figure className={`cut p-4 text-ink [--depth:calc(var(--u)*0.6)] ${i % 2 ? 'cut-2 [--shade:var(--color-azure)]' : '[--shade:var(--color-leaf)]'}`}>
                    <img src={g.photo} alt="" className="aspect-[4/3] w-full bg-ink object-contain" />
                    <figcaption className="px-1 pb-1 pt-4">
                      <p className="mb-2 text-sm font-bold">Photo from {g.owner}</p>
                      <p className="text-xl font-extrabold leading-tight [overflow-wrap:anywhere]">{g.caption}</p>
                      <p className="mt-2 flex items-center gap-2 font-bold">
                        <Character index={g.character} className="h-11" />
                        <span className="truncate pt-1">{g.author}</span>
                        <span className="ml-auto shrink-0 pt-1">{g.isFinal && 'Final, '}{g.votes} {g.votes === 1 ? 'vote' : 'votes'}</span>
                      </p>
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function Podium({ player, height, size, mood, delay, edge }) {
  if (!player) return <div />;
  return (
    <div className="flex min-w-0 flex-col items-center">
      <p className="max-w-full truncate pt-1 text-2xl font-extrabold">{player.name}</p>
      <p className="mb-2 font-display text-xl tabular-nums">{player.score.toLocaleString()}</p>
      <div className={`${size} animate-drop`} style={{ animationDelay: delay }}>
        <Character index={player.character} mood={mood} className={`w-full ${mood === 'happy' ? 'animate-hop' : ''}`} />
      </div>
      <div className={`cut ${edge} -mt-1 grid w-full place-content-center font-display text-3xl leading-none [--depth:0px] [--skew:0.12em] ${height}`}>
        <span className="absolute inset-y-0 left-1/2 -z-[1] w-12 -translate-x-1/2 bg-white" />
        <span className="grid size-[1.5em] place-content-center rounded-full bg-white pt-[0.12em] text-ink">{player.rank}</span>
      </div>
    </div>
  );
}

function Confetti() {
  const [dots] = useState(() => Array.from({ length: 70 }, (_, i) => ({
    left: `${Math.random() * 100}%`,
    width: `calc(var(--u) * ${0.7 + Math.random() * 0.9})`,
    background: ['#fff', 'var(--color-leaf)', 'var(--color-ink)', 'var(--color-azure)'][i % 4],
    animationDuration: `${2.5 + Math.random() * 2.5}s`,
    animationDelay: `${0.8 + Math.random() * 1.5}s`,
    '--sway': `${Math.random() * 120 - 60}px`,
  })));
  return (
    <div className="confetti pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {dots.map((style, i) => <i key={i} style={style} />)}
    </div>
  );
}
