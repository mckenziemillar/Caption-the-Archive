import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import { Game, GameError } from './game.js';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so no accidental words
const MAX_ROOMS = 500;
const ROOM_IDLE_MS = 30 * 60_000;

export function createGameServer({ durations } = {}) {
  const app = express();
  const server = http.createServer(app);
  // Short pings so a locked phone is noticed within about 10 seconds.
  const io = new Server(server, { pingInterval: 5000, pingTimeout: 5000, maxHttpBufferSize: 20_000 });
  const rooms = new Map();

  function newRoomCode() {
    let code;
    do {
      code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');
    } while (rooms.has(code));
    return code;
  }

  const findRoom = (code) => rooms.get(String(code ?? '').toUpperCase());

  function createRoom() {
    const code = newRoomCode();
    const room = { code, hostKey: randomUUID(), photos: new Map(), sockets: new Set(), idleSince: Date.now() };
    room.game = new Game(code, { durations, onChange: () => broadcast(room) });
    rooms.set(code, room);
    return room;
  }

  // ---- state sync: every change sends each screen its own full view ----

  function send(room, socket) {
    const { role, playerId, canControl } = socket.data;
    if (role === 'host') socket.emit('state', { ...room.game.hostView(), canControl });
    else if (room.game.players.has(playerId)) socket.emit('state', room.game.playerView(playerId));
  }

  function broadcast(room) {
    for (const socket of room.sockets) send(room, socket);
  }

  // ---- HTTP: create, join, upload ----

  const withRoom = (handler) => (req, res) => {
    const room = findRoom(req.params.code);
    if (!room) return res.status(404).json({ error: 'No game with that code. Check the TV and try again.' });
    try {
      handler(room, req, res);
    } catch (err) {
      if (!(err instanceof GameError)) throw err;
      res.status(400).json({ error: err.message });
    }
  };

  app.post('/api/rooms', (req, res) => {
    if (rooms.size >= MAX_ROOMS) return res.status(503).json({ error: 'Too many games running. Try again later.' });
    const room = createRoom();
    res.json({ roomCode: room.code, hostKey: room.hostKey });
  });

  app.post('/api/rooms/:code/players', express.json({ limit: '2kb' }), withRoom((room, req, res) => {
    const player = room.game.addPlayer(req.body?.name);
    res.json({ roomCode: room.code, playerId: player.id, displayName: player.name });
  }));

  // Phones shrink photos to under 300 KB first, so 500 KB is a generous limit.
  app.post('/api/rooms/:code/photo', express.raw({ type: ['image/jpeg', 'image/webp'], limit: '500kb' }),
    withRoom((room, req, res) => {
      const type = imageType(req.body);
      if (!type) throw new GameError('That file is not a photo we can use.');
      const playerId = req.get('x-player-id');
      const old = room.game.getPlayer(playerId).photo;
      const id = randomUUID();
      const url = `/photos/${room.code}/${id}`;
      room.photos.set(id, { type, data: req.body });
      try {
        room.game.setPhoto(playerId, url);
      } catch (err) {
        room.photos.delete(id);
        throw err;
      }
      if (old) room.photos.delete(old.split('/').pop());
      res.json({ photo: url });
    }));

  app.get('/photos/:code/:id', (req, res) => {
    const photo = findRoom(req.params.code)?.photos.get(req.params.id);
    if (!photo) return res.sendStatus(404);
    res.set({ 'Content-Type': photo.type, 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
    res.send(photo.data);
  });

  // Lets the QR code point at this computer's Wi-Fi address when the host
  // screen is open on localhost, which phones can't reach.
  app.get('/api/lan', (req, res) => res.json({ ip: lanAddress() }));

  if (existsSync(DIST)) {
    app.use(express.static(DIST));
    app.get('/{*path}', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(DIST, 'index.html'));
    });
  }

  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That photo is too large.' });
    console.error(err);
    res.status(err.status ?? 500).json({ error: 'Something went wrong. Try again.' });
  });

  // ---- sockets ----

  // Identity comes with the handshake, so every reconnect signs itself back in.
  io.use((socket, next) => {
    const { roomCode, playerId, hostKey, role } = socket.handshake.auth;
    const room = findRoom(roomCode);
    if (!room) return next(new Error('room-not-found'));
    if (role === 'host') {
      socket.data = { room, role, canControl: hostKey === room.hostKey };
    } else {
      if (!room.game.players.has(playerId)) return next(new Error('player-not-found'));
      socket.data = { room, role: 'player', playerId };
    }
    next();
  });

  io.on('connection', (socket) => {
    const { room, role, playerId } = socket.data;
    const { game } = room;
    room.sockets.add(socket);
    if (role === 'player') game.setConnected(playerId, true);
    send(room, socket);

    // Runs an action and replies { ok } or { error } to the sender.
    const on = (event, action) => {
      socket.on(event, (payload, reply) => {
        if (typeof payload === 'function') [payload, reply] = [{}, payload];
        let result = { ok: true };
        try {
          action(payload ?? {});
        } catch (err) {
          if (!(err instanceof GameError)) console.error(err);
          result = { error: err instanceof GameError ? err.message : 'Something went wrong. Try again.' };
        }
        if (typeof reply === 'function') reply(result);
      });
    };
    const onHost = (event, action) => on(event, (payload) => {
      if (!socket.data.canControl) throw new GameError('Only the host can do that.');
      action(payload);
    });

    on('sync', () => send(room, socket));

    if (role === 'player') {
      on('caption:draft', (m) => game.saveDraft(playerId, m.matchupId, m.text));
      on('caption:submit', (m) => game.submitCaption(playerId, m.matchupId, m.text));
      on('vote', (m) => game.vote(playerId, m.matchupId, m.choice));
      on('final:photo', () => game.confirmFinalPhoto(playerId));
      on('final:vote', (m) => game.castVotes(playerId, m.matchupId, m.votes, m.send));
      on('photo:vote', (m) => game.castVotes(playerId, m.matchupId, m.votes, m.send));
    }

    onHost('host:start', () => game.start());
    // `phase` is what the host was looking at, so a double tap can't skip twice.
    onHost('host:next', ({ phase, matchupId }) => {
      const current = game.hostView();
      if (phase !== current.phase || matchupId !== current.matchup?.id) return;
      game.next();
    });
    onHost('host:again', () => {
      game.playAgain();
      room.photos.clear();
    });
    onHost('host:kick', ({ seat }) => {
      const gone = game.kick(seat);
      for (const s of [...room.sockets]) {
        if (s.data.playerId !== gone.id) continue;
        s.emit('kicked');
        s.disconnect(true);
      }
    });

    socket.on('disconnect', () => {
      room.sockets.delete(socket);
      room.idleSince = Date.now();
      const stillHere = [...room.sockets].some((s) => s.data.playerId === playerId);
      if (role === 'player' && !stillHere) game.setConnected(playerId, false);
    });
  });

  const cleanup = setInterval(() => {
    for (const room of rooms.values()) {
      if (room.sockets.size === 0 && Date.now() - room.idleSince > ROOM_IDLE_MS) {
        room.game.destroy();
        rooms.delete(room.code);
      }
    }
  }, 60_000);

  return {
    http: server,
    close() {
      clearInterval(cleanup);
      for (const room of rooms.values()) room.game.destroy();
      io.close();
    },
  };
}

// Checks the actual bytes instead of trusting the Content-Type header.
function imageType(data) {
  if (!Buffer.isBuffer(data) || data.length < 12) return null;
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

function lanAddress() {
  const all = Object.values(os.networkInterfaces()).flat();
  const usable = all.filter((a) => a.family === 'IPv4' && !a.internal).map((a) => a.address);
  return usable.find((ip) => ip.startsWith('192.168.')) ?? usable[0] ?? null;
}
