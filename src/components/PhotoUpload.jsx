import { useEffect, useState } from 'react';
import { uploadPhoto } from '../api';
import { compressImage } from '../compressImage';
import { Button, ErrorText, Print } from './ui';
import Character from './Character';

const WORDS = {
  LOBBY: {
    ask: 'Hand over a photo',
    why: 'Two other players will write captions for it, so pick a good one.',
    done: "You're in",
    wait: 'The game starts when the host is ready.',
  },
  UPLOAD: {
    ask: 'Round 2: new photo',
    why: 'Same deal as before, so find something even better.',
    done: 'Got it',
    wait: "Round 2 starts when everyone's photo is in.",
  },
  FINAL_PICK: {
    ask: 'Last place picks',
    why: "That's you. Everyone will caption this one, so make it count.",
    done: 'This one?',
    wait: "Everyone gets this photo, and 5 votes each.",
  },
};

// `onConfirm` is only for the final round, where one photo is picked for everybody.
export default function PhotoUpload({ state, session, onConfirm }) {
  const words = WORDS[state.phase];
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState(null); // null | 'shrinking' | 0-100
  const [size, setSize] = useState(null);
  const [error, setError] = useState(null);
  const busy = status !== null;

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function pick(e) {
    const file = e.target.files[0];
    e.target.value = ''; // so picking the same photo again still works
    if (!file) return;
    setError(null);
    setStatus('shrinking');
    try {
      const blob = await compressImage(file);
      setPreview(URL.createObjectURL(blob));
      setSize(Math.round(blob.size / 1024));
      setStatus(0);
      await uploadPhoto(session.roomCode, session.playerId, blob, setStatus);
    } catch (err) {
      setError(err.message);
      setPreview(null);
    }
    setStatus(null);
  }

  const shown = preview ?? state.photo;
  const ready = state.photo && !busy;
  return (
    <div className="flex flex-1 flex-col gap-4 text-center has-[input:focus-visible]:[&_label]:outline-4 has-[input:focus-visible]:[&_label]:outline-white">
      <h1 className="shout text-4xl">{ready ? words.done : words.ask}</h1>
      <p className="text-balance text-lg">
        {ready ? words.wait : words.why}
      </p>
      {shown ? (
        <div className="relative mx-auto mt-2">
          <Print src={shown} alt="Your photo" className="-rotate-1" imgClass={`max-w-full ${onConfirm ? 'max-h-[26dvh]' : 'max-h-[36dvh]'}`} />
          <Character index={state.character} mood={ready ? 'happy' : 'busy'} className="absolute -bottom-9 -right-4 w-24" />
        </div>
      ) : (
        <Character index={state.character} mood={busy ? 'busy' : 'asleep'} className="mx-auto my-auto h-[32dvh] max-h-56" />
      )}
      <div role="status" className="mt-5 min-h-7 font-bold drop-shadow-[0_2px_0_#0a0a0a]">
        {status === 'shrinking' && <p>Getting your photo ready…</p>}
        {typeof status === 'number' && (
          <>
            <p>Uploading {status}%</p>
            <div className="mt-1 h-5 border-4 border-ink bg-ink">
              <div className="h-full bg-white transition-[width]" style={{ width: `${status}%` }} />
            </div>
          </>
        )}
        {ready && !error && <p>Photo uploaded{size ? ` (${size} KB)` : ''}</p>}
      </div>
      <ErrorText>{error}</ErrorText>
      <input id="photo" type="file" accept="image/*" onChange={pick} disabled={busy} className="sr-only" aria-label="Choose a photo" />
      <div className="mt-auto space-y-4">
        {onConfirm && ready && (
          <Button tone="maroon" className="w-full" onClick={onConfirm}>Use this photo</Button>
        )}
        <label
          htmlFor="photo"
          className={`cut pressable grid min-h-15 place-content-center pt-1 font-display text-xl text-white ${busy ? 'opacity-50' : ''} ${
            ready ? '[--fill:var(--color-ink)] [--shade:transparent]' : '[--fill:var(--color-wine)]'
          }`}
        >
          {ready ? 'Swap photo' : 'Choose a photo'}
        </label>
      </div>
    </div>
  );
}
