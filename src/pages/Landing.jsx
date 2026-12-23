import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createRoom } from '../api';
import { getSession, saveHostKey } from '../session';
import { Button, ErrorText } from '../components/ui';
import Character from '../components/Character';
import JoinForm from '../components/JoinForm';
import Logo from '../components/Logo';
import Snowscape from '../components/Snowscape';

const LINEUP = [13, 0, 15, 2, 19, 6, 4];

export default function Landing() {
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const session = getSession();

  async function host() {
    setBusy(true);
    setError(null);
    try {
      const { roomCode, hostKey } = await createRoom();
      saveHostKey(roomCode, hostKey);
      navigate(`/host/${roomCode}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="scene min-h-dvh">
      <Snowscape className="!fixed" />
      <main className="mx-auto grid min-h-dvh max-w-7xl content-center items-center gap-8 px-5 py-8 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
        <div className="mx-auto w-full max-w-sm lg:max-w-none">
          <h1><Logo className="w-full" /></h1>
          <p className="mx-auto mt-2 max-w-lg text-balance text-center text-lg lg:text-xl">
            Everyone hands over a photo. You write the captions. The room decides who's funniest.
          </p>
          <div className="mt-6 hidden grid-cols-7 items-end gap-2 lg:grid">
            {LINEUP.map((index, i) => <Character key={index} index={index} mood={i % 3 === 1 ? 'happy' : 'idle'} />)}
          </div>
        </div>
        <div className="mx-auto w-full max-w-sm space-y-8 lg:max-w-none">
          {session && (
            <Link
              to={`/play/${session.roomCode}`}
              className="cut cut-2 pressable block px-6 pb-4 pt-5 text-lg font-bold text-white [--fill:var(--color-leaf)] [--shade:var(--color-forest)]"
            >
              Go back to {session.roomCode} as {session.displayName}
            </Link>
          )}
          <JoinForm />
          <div className="space-y-3 text-center">
            <p className="drop-shadow-[0_2px_0_#0a0a0a]">Got the big screen?</p>
            <Button className="w-full" tone="green" onClick={host} disabled={busy}>
              {busy ? 'Opening a room…' : 'Host a game'}
            </Button>
            <ErrorText>{error}</ErrorText>
          </div>
        </div>
      </main>
    </div>
  );
}
