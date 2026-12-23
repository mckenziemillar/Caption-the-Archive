async function post(path, body) {
  let res;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new Error("Can't reach the game. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data;
}

export const createRoom = () => post('/api/rooms');
export const joinRoom = (code, name) => post(`/api/rooms/${encodeURIComponent(code)}/players`, { name });

// XMLHttpRequest because fetch can't report upload progress.
export function uploadPhoto(roomCode, playerId, blob, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/rooms/${roomCode}/photo`);
    xhr.setRequestHeader('Content-Type', blob.type);
    xhr.setRequestHeader('x-player-id', playerId);
    xhr.timeout = 30_000;
    xhr.upload.onprogress = (e) => onProgress(Math.round((100 * e.loaded) / e.total));
    xhr.onload = () => {
      if (xhr.status === 200) return resolve();
      let message = 'The upload failed. Try again.';
      try { message = JSON.parse(xhr.responseText).error; } catch { /* not JSON */ }
      reject(new Error(message));
    };
    xhr.onerror = xhr.ontimeout = () => reject(new Error('The upload failed. Check your connection and try again.'));
    xhr.send(blob);
  });
}
