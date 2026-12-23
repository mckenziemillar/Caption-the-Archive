// localStorage can throw (private mode, blocked cookies), so every call is wrapped.
function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* play on without it */ }
}

const PLAYER = 'caption-archive:player';
const hostKeyName = (code) => `caption-archive:host:${code}`;

// { roomCode, playerId, displayName }
export const getSession = () => read(PLAYER);
export const saveSession = (session) => write(PLAYER, session);
export function clearSession() {
  try { localStorage.removeItem(PLAYER); } catch { /* nothing to clear */ }
}

export const getHostKey = (code) => read(hostKeyName(code));
export const saveHostKey = (code, key) => write(hostKeyName(code), key);
