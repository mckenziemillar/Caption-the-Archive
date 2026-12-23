import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { joinRoom } from '../api';
import { getSession, saveSession } from '../session';
import { Button, ErrorText, Field } from './ui';

export default function JoinForm({ roomCode = '', notice, onJoined }) {
  const navigate = useNavigate();
  const [code, setCode] = useState(roomCode);
  const [name, setName] = useState(getSession()?.displayName ?? '');
  const [error, setError] = useState(notice);
  const [busy, setBusy] = useState(false);

  async function join(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const session = await joinRoom(code, name);
      saveSession(session);
      onJoined?.(session);
      navigate(`/play/${session.roomCode}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={join} className="cut space-y-4 p-6 pb-7 text-ink [--depth:0.6em] ">
      <Field
        label="Room code" id="code" value={code} maxLength={4} placeholder="4 letters on the TV"
        autoCapitalize="characters" spellCheck="false"
        className="uppercase tracking-[0.25em] placeholder:text-lg placeholder:normal-case placeholder:tracking-normal"
        onChange={(e) => setCode(e.target.value.replace(/[^a-z]/gi, '').toUpperCase())}
      />
      <Field label="Your name" id="name" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} />
      <ErrorText>{error}</ErrorText>
      <Button type="submit" tone="maroon" className="w-full" disabled={busy || code.length !== 4 || !name.trim()}>
        {busy ? 'Joining…' : 'Join game'}
      </Button>
    </form>
  );
}
