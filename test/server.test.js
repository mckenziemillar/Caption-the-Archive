import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { io } from 'socket.io-client';
import { createGameServer } from '../server/app.js';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000)]);
let server, url;
const sockets = [];

before(async () => {
  server = createGameServer({
    durations: {
      WRITING: 4000, VOTING: 1500, MATCHUP_REVEAL: 60, LEADERBOARD: 60,
      UPLOAD: 4000, PHOTO_VOTING: 1500, PHOTO_REVEAL: 60, FINAL_ROLL: 60, FINAL_PICK: 3000, FINAL_WRITING: 3000, FINAL_VOTING: 3000, FINAL_REVEAL: 60,
    },
  });
  await new Promise((done) => server.http.listen(0, done));
  url = `http://localhost:${server.http.address().port}`;
});
after(() => {
  sockets.forEach((s) => s.disconnect());
  server.close();
});

const post = (path, body) =>
  fetch(url + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  }).then(async (r) => ({ status: r.status, ...(await r.json()) }));

const upload = (room, playerId, body = JPEG, type = 'image/jpeg') =>
  fetch(`${url}/api/rooms/${room}/photo`, {
    method: 'POST', headers: { 'Content-Type': type, 'x-player-id': playerId }, body,
  });

function connect(auth, onState = () => {}) {
  const socket = io(url, { auth, forceNew: true, transports: ['websocket'] });
  sockets.push(socket);
  socket.on('state', (s) => { socket.state = s; onState(s, socket); });
  return socket;
}

async function until(check, what, ms = 15_000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > ms) throw new Error(`Timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

async function makeRoom(count) {
  const { roomCode, hostKey } = await post('/api/rooms');
  const players = [];
  for (let i = 0; i < count; i++) {
    const p = await post(`/api/rooms/${roomCode}/players`, { name: `P${i}` });
    await upload(roomCode, p.playerId);
    players.push(p);
  }
  return { roomCode, hostKey, players };
}

test('rooms get a 4-letter code and unknown rooms are a 404', async () => {
  const room = await post('/api/rooms');
  assert.match(room.roomCode, /^[A-Z]{4}$/);
  const res = await post('/api/rooms/zzzz/players', { name: 'A' });
  assert.equal(res.status, 404);
  assert.match(res.error, /No game/);
});

test('room codes work in lowercase', async () => {
  const { roomCode } = await post('/api/rooms');
  const res = await post(`/api/rooms/${roomCode.toLowerCase()}/players`, { name: 'A' });
  assert.equal(res.status, 200);
  assert.ok(res.playerId);
});

test('uploads must be a small real image from a player in the room', async () => {
  const { roomCode, players } = await makeRoom(1);
  const id = players[0].playerId;
  assert.equal((await upload(roomCode, 'nope')).status, 400);
  assert.equal((await upload(roomCode, id, Buffer.from('<script>'))).status, 400);
  assert.equal((await upload(roomCode, id, Buffer.concat([JPEG, Buffer.alloc(600_000)]))).status, 413);
  const ok = await (await upload(roomCode, id)).json();
  const photo = await fetch(url + ok.photo);
  assert.equal(photo.headers.get('content-type'), 'image/jpeg');
  assert.equal((await photo.arrayBuffer()).byteLength, JPEG.length);
});

test('only the host can control the game', async () => {
  const { roomCode, hostKey, players } = await makeRoom(4);
  const player = connect({ roomCode, playerId: players[0].playerId });
  const viewer = connect({ roomCode, role: 'host' });
  const host = connect({ roomCode, role: 'host', hostKey });
  await until(() => player.state && viewer.state && host.state, 'first states');
  assert.equal(viewer.state.canControl, false);
  assert.equal(host.state.canControl, true);
  assert.match((await player.emitWithAck('host:start')).error, /host/);
  assert.match((await viewer.emitWithAck('host:start')).error, /host/);
  assert.deepEqual(await host.emitWithAck('host:start'), { ok: true });
});

test('a bad session is turned away with a reason', async () => {
  const { roomCode } = await post('/api/rooms');
  const reason = (auth) => new Promise((done) => connect(auth).on('connect_error', (e) => done(e.message)));
  assert.equal(await reason({ roomCode: 'ZZZZ', playerId: 'x' }), 'room-not-found');
  assert.equal(await reason({ roomCode, playerId: 'x' }), 'player-not-found');
});

test('garbage messages do not crash the server', async () => {
  const { roomCode, hostKey, players } = await makeRoom(4);
  const player = connect({ roomCode, playerId: players[0].playerId });
  const host = connect({ roomCode, role: 'host', hostKey });
  await until(() => player.state && host.state, 'states');
  player.emit('vote');
  player.emit('caption:submit', null, 'not a function');
  player.emit('caption:draft', { text: { a: 1 } });
  host.emit('host:kick', {});
  player.emit('final:vote', { matchupId: 'x', votes: 7 });
  assert.ok((await player.emitWithAck('final:photo')).error);
  assert.ok((await player.emitWithAck('vote', null)).error);
});

test('a kicked player is told and cannot come back on the same session', async () => {
  const { roomCode, hostKey, players } = await makeRoom(5);
  const auth = { roomCode, playerId: players[0].playerId };
  const player = connect(auth);
  const host = connect({ roomCode, role: 'host', hostKey });
  await until(() => player.state && host.state, 'states');
  let kicked = false;
  player.on('kicked', () => { kicked = true; });
  const { seat } = host.state.players.find((p) => p.name === 'P0');
  await host.emitWithAck('host:kick', { seat });
  await until(() => kicked && !player.connected, 'kick');
  const error = await new Promise((done) => connect(auth).on('connect_error', (e) => done(e.message)));
  assert.equal(error, 'player-not-found');
});

test('a player who drops mid-game comes back to the same prompt and draft', async () => {
  const { roomCode, hostKey, players } = await makeRoom(4);
  const auth = { roomCode, playerId: players[0].playerId };
  const first = connect(auth);
  const host = connect({ roomCode, role: 'host', hostKey });
  await until(() => first.state && host.state, 'states');
  await host.emitWithAck('host:start');
  await until(() => first.state.phase === 'WRITING', 'writing');
  const { matchupId } = first.state.prompt;
  first.emit('caption:draft', { matchupId, text: 'half a jo' });
  await new Promise((r) => setTimeout(r, 50));
  first.disconnect();
  await until(() => !host.state.players.find((p) => p.name === 'P0').connected, 'offline mark');
  const second = connect(auth);
  await until(() => second.state, 'reconnect');
  assert.equal(second.state.prompt.matchupId, matchupId);
  assert.equal(second.state.prompt.draft, 'half a jo');
});

test('20 players play all 3 rounds, with double taps and dropouts', async () => {
  const { roomCode, hostKey, players } = await makeRoom(20);
  const host = connect({ roomCode, role: 'host', hostKey });
  const seen = new Set();
  let doubleAccepted = 0;

  const play = (state, socket) => {
    const i = socket.index;
    if (state.prompt && i !== 7 && !seen.has(i + state.prompt.matchupId)) {
      seen.add(i + state.prompt.matchupId);
      const msg = { matchupId: state.prompt.matchupId, text: `joke by ${i}` };
      Promise.all([socket.emitWithAck('caption:submit', msg), socket.emitWithAck('caption:submit', msg)])
        .then((r) => { if (r.filter((x) => x.ok).length !== 1) doubleAccepted++; });
    }
    if (state.phase === 'UPLOAD' && !state.photo && i !== 9 && !seen.has(`${i}upload`)) {
      seen.add(`${i}upload`);
      upload(roomCode, players[i].playerId);
    }
    if (state.phase === 'FINAL_PICK' && state.isPicker && !seen.has('pick')) {
      seen.add('pick');
      upload(roomCode, players[i].playerId).then(() => socket.emitWithAck('final:photo'));
    }
    if (state.phase === 'PHOTO_VOTING' && !state.photoVote.sent && !seen.has(`${i}photo`)) {
      seen.add(`${i}photo`);
      const [x, y] = state.photoVote.photos.filter((p) => !state.photoVote.mine.includes(p.id));
      socket.emit('photo:vote', { matchupId: state.photoVote.id, votes: { [x.id]: 4, [y.id]: 1 }, send: true });
    }
    if (state.phase === 'FINAL_VOTING' && !state.final.sent && !seen.has(`${i}final`)) {
      seen.add(`${i}final`);
      const [x, y] = state.final.captions.filter((c) => c.id !== state.final.mine);
      socket.emit('final:vote', { matchupId: state.final.id, votes: { [x.id]: 3, [y.id]: 2 }, send: true });
    }
    if (state.matchup?.canVote && i !== 3 && !seen.has(i + 'v' + state.matchup.id)) {
      seen.add(i + 'v' + state.matchup.id);
      const msg = { matchupId: state.matchup.id, choice: Math.random() < 0.5 ? 'A' : 'B' };
      socket.emit('vote', msg);
      socket.emit('vote', msg);
    }
  };
  const phones = players.map((p, index) => {
    const s = connect({ roomCode, playerId: p.playerId }, play);
    s.index = index;
    return s;
  });
  await until(() => host.state?.players.every((p) => p.connected), 'everyone connected');
  await host.emitWithAck('host:start');
  await until(() => host.state.phase !== 'WRITING', 'voting'); // player 7 never writes
  phones[5].disconnect();
  await until(() => host.state.phase === 'GAME_OVER', 'the end', 90_000);

  assert.equal(doubleAccepted, 0);
  assert.equal(host.state.players.length, 20);
  assert.ok(host.state.gallery.length >= 38);
  assert.ok(seen.has('pick') && seen.has('0final') && seen.has('0photo'));
  assert.ok(host.state.players[0].score > 0);
  await until(() => phones[0].state.phase === 'GAME_OVER', 'phones to finish');
});
