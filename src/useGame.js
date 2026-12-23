import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

// Connects to a room and mirrors whatever state the server sends.
// `auth` goes out with every handshake, so a reconnect lands back in the
// right place without any extra work.
export function useGame(auth) {
  const [state, setState] = useState(null);
  const [online, setOnline] = useState(false);
  const [ended, setEnded] = useState(null); // 'kicked' | 'room-not-found' | 'player-not-found'
  const socketRef = useRef(null);
  const authKey = JSON.stringify(auth);

  useEffect(() => {
    const socket = io({ auth: JSON.parse(authKey), reconnectionDelayMax: 2000, forceNew: true });
    socketRef.current = socket;

    socket.on('connect', () => setOnline(true));
    socket.on('disconnect', () => setOnline(false));
    // Turn "time left" into a local deadline so phone clocks don't matter.
    socket.on('state', (s) => setState({ ...s, deadline: s.remainingMs === null ? null : Date.now() + s.remainingMs }));
    socket.on('kicked', () => setEnded('kicked'));
    socket.on('connect_error', (err) => {
      if (err.message.endsWith('-not-found')) setEnded(err.message);
    });

    // After a phone unlocks, the old connection may look open but be dead.
    const onVisible = async () => {
      if (document.visibilityState !== 'visible') return;
      if (!socket.connected) return socket.connect();
      try {
        await socket.timeout(2000).emitWithAck('sync');
      } catch {
        socket.disconnect().connect();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      socket.disconnect();
    };
  }, [authKey]);

  // Resolves to { ok } or { error }, never throws.
  const send = useCallback(async (event, payload = {}) => {
    try {
      return await socketRef.current.timeout(5000).emitWithAck(event, payload);
    } catch {
      return { error: 'No connection. Try again in a moment.' };
    }
  }, []);

  return { state, online, ended, send };
}
