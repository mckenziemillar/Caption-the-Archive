import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/game.js';

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'] }));
afterEach(() => mock.timers.reset());

function lobby(playerCount = 5, photoCount = playerCount) {
  const game = new Game('TEST');
  const players = Array.from({ length: playerCount }, (_, i) => game.addPlayer(`Player ${i}`));
  players.forEach((p) => game.setConnected(p.id, true));
  players.slice(0, photoCount).forEach((p) => game.setPhoto(p.id, `/photos/${p.name}`));
  return { game, players };
}

function started(...args) {
  const setup = lobby(...args);
  setup.game.start();
  return setup;
}

function writeAll(game, players, skip = []) {
  for (const p of players) {
    if (skip.includes(p)) continue;
    for (let prompt; (prompt = game.playerView(p.id).prompt); ) {
      game.submitCaption(p.id, prompt.matchupId, `${p.name} on ${prompt.matchupId}`);
    }
  }
}

const voters = (game, players) => players.filter((p) => game.playerView(p.id).matchup?.canVote);

// lobby
test('names are trimmed, must be unique, and cannot be empty', () => {
  const game = new Game('TEST');
  assert.equal(game.addPlayer('  Ana  ').name, 'Ana');
  assert.throws(() => game.addPlayer('ana'), /taken/);
  assert.throws(() => game.addPlayer('   '), /name/);
});

test('the room is full at 20 players', () => {
  const { game } = lobby(20);
  assert.throws(() => game.addPlayer('Late'), /full/);
});

test('start needs 4 photos but not a photo from everyone', () => {
  const { game, players } = lobby(6, 3);
  assert.throws(() => game.start(), /4 photos/);
  game.setPhoto(players[3].id, '/photos/x');
  game.start();
  assert.equal(game.phase, 'WRITING');
});

test('nobody can join or upload once the game has started', () => {
  const { game, players } = started();
  assert.throws(() => game.addPlayer('Late'), /started/);
  assert.throws(() => game.setPhoto(players[0].id, '/x'), /started/);
});

test('every player gets their own character, and kicked ones are reused', () => {
  const { game, players } = lobby(20);
  const seen = game.hostView().players.map((p) => p.character).sort((a, b) => a - b);
  assert.deepEqual(seen, Array.from({ length: 20 }, (_, i) => i));
  const { character } = game.playerView(players[4].id);
  game.kick(players[4].seat);
  assert.equal(game.playerView(game.addPlayer('New').id).character, character);
});

// writing
test('the TV knows which players have finished writing', () => {
  const { game, players } = started(5);
  assert.ok(game.hostView().players.every((p) => p.done === false));
  for (let k = 0; k < 2; k++) {
    game.submitCaption(players[0].id, game.playerView(players[0].id).prompt.matchupId, 'x');
  }
  const done = game.hostView().players.filter((p) => p.done).map((p) => p.name);
  assert.deepEqual(done, ['Player 0']);
});

test('players get one prompt at a time and move to the next after submitting', () => {
  const { game, players } = started(5);
  const p = players[0];
  const first = game.playerView(p.id).prompt;
  assert.equal(first.number, 1);
  assert.equal(first.total, 2);
  game.submitCaption(p.id, first.matchupId, 'one');
  const second = game.playerView(p.id).prompt;
  assert.equal(second.number, 2);
  assert.notEqual(second.matchupId, first.matchupId);
  game.submitCaption(p.id, second.matchupId, 'two');
  assert.equal(game.playerView(p.id).prompt, null);
  assert.equal(game.hostView().writing.finished, 1);
});

test('caption rules: no duplicates, no blanks, no strangers, 120 characters max', () => {
  const { game, players } = started(5);
  const { matchupId } = game.playerView(players[0].id).prompt;
  const stranger = players.find((p) => !game.matchups.find((m) => m.id === matchupId).captions.some((c) => c.playerId === p.id));
  assert.throws(() => game.submitCaption(players[0].id, matchupId, '  '), /caption/);
  assert.throws(() => game.submitCaption(stranger.id, matchupId, 'hi'), /not yours/);
  game.submitCaption(players[0].id, matchupId, 'x'.repeat(300));
  assert.equal(game.matchups.find((m) => m.id === matchupId).captions.find((c) => c.playerId === players[0].id).text.length, 120);
  assert.throws(() => game.submitCaption(players[0].id, matchupId, 'again'), /already/);
});

test('writing ends early when everyone has finished', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  assert.equal(game.phase, 'VOTING');
});

test('writing lasts 3 minutes, no matter what', () => {
  const { game, players } = started(5);
  writeAll(game, players, [players[0]]);
  mock.timers.tick(179_999);
  assert.equal(game.phase, 'WRITING');
  mock.timers.tick(1);
  assert.notEqual(game.phase, 'WRITING');
});

test('a typed but unsent caption is used when time runs out', () => {
  const { game, players } = started(5);
  const { matchupId } = game.playerView(players[0].id).prompt;
  game.saveDraft(players[0].id, matchupId, 'almost done');
  assert.equal(game.playerView(players[0].id).prompt.draft, 'almost done');
  mock.timers.tick(180_000);
  const caption = game.matchups.find((m) => m.id === matchupId).captions.find((c) => c.playerId === players[0].id);
  assert.equal(caption.text, 'almost done');
});

test('if nobody does anything at all, the game still ends by itself', () => {
  const { game } = started(5);
  for (let i = 0; i < 20 * 60; i++) mock.timers.tick(1000);
  assert.equal(game.phase, 'GAME_OVER');
});

// voting
test('captions are anonymous while voting', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  const views = [game.hostView(), ...players.map((p) => game.playerView(p.id))];
  for (const v of views) {
    assert.equal(v.matchup.captions.length, 2);
    for (const c of v.matchup.captions) assert.deepEqual(Object.keys(c).sort(), ['label', 'text']);
  }
});

test('player ids are never shown to anyone else', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  const ids = players.map((p) => p.id);
  for (let i = 0; i < 80; i++) {
    const host = JSON.stringify(game.hostView());
    assert.ok(!ids.some((id) => host.includes(id)));
    for (const p of players) {
      const view = JSON.stringify(game.playerView(p.id));
      assert.ok(!ids.some((id) => id !== p.id && view.includes(id)));
    }
    if (game.phase !== 'GAME_OVER') game.next();
  }
  assert.equal(game.phase, 'GAME_OVER');
});

test('authors cannot vote and voters vote once', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  const { id } = game.hostView().matchup;
  const canVote = voters(game, players);
  const author = players.find((p) => !canVote.includes(p));
  assert.equal(canVote.length, 3);
  assert.throws(() => game.vote(author.id, id, 'A'), /own/);
  assert.throws(() => game.vote(canVote[0].id, id, 'C'), /A or B/);
  game.vote(canVote[0].id, id, 'A');
  assert.throws(() => game.vote(canVote[0].id, id, 'B'), /already/);
  assert.equal(game.hostView().voting.cast, 1);
});

test('a late vote for an earlier matchup is rejected', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  const oldId = game.hostView().matchup.id;
  game.next();
  game.next();
  if (game.phase === 'LEADERBOARD') game.next();
  assert.equal(game.phase, 'VOTING');
  assert.throws(() => game.vote(voters(game, players)[0].id, oldId, 'A'), /closed/);
});

test('voting ends after 30 seconds and reveal after 8', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  mock.timers.tick(30_000);
  assert.equal(game.phase, 'MATCHUP_REVEAL');
  mock.timers.tick(8_000);
  assert.equal(game.phase, 'VOTING');
});

test('voting ends early once every connected voter has voted', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  const { id } = game.hostView().matchup;
  const [a, b, c] = voters(game, players);
  game.setConnected(c.id, false);
  game.vote(a.id, id, 'A');
  assert.equal(game.phase, 'VOTING');
  game.vote(b.id, id, 'B');
  assert.equal(game.phase, 'MATCHUP_REVEAL');
});

// scoring
test('100 points per vote', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  const { id } = game.hostView().matchup;
  const [a, b, c] = voters(game, players);
  game.vote(a.id, id, 'A');
  game.vote(b.id, id, 'A');
  game.vote(c.id, id, 'B');
  const [A, B] = game.hostView().matchup.captions;
  assert.deepEqual([A.points, B.points], [200, 100]);
  assert.deepEqual([A.percent, B.percent], [67, 33]);
  assert.ok(A.author && B.author);
  assert.equal(A.character, game.hostView().players.find((p) => p.name === A.author).character);
  assert.equal(game.hostView().players.find((p) => p.name === A.author).score, 200);
});

test('a unanimous sweep adds 250', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  const { id } = game.hostView().matchup;
  for (const p of voters(game, players)) game.vote(p.id, id, 'B');
  const [A, B] = game.hostView().matchup.captions;
  assert.deepEqual([A.points, B.points], [0, 550]);
  assert.equal(B.sweep, true);
});

test('no votes means no points', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  game.next();
  assert.deepEqual(game.hostView().matchup.captions.map((c) => c.points), [0, 0]);
});

test('a missing caption skips the vote and the opponent wins by default', () => {
  const { game, players } = started(5);
  writeAll(game, players, [players[0]]);
  mock.timers.tick(180_000);
  while (!(game.phase === 'MATCHUP_REVEAL' && game.hostView().matchup.walkover)) {
    assert.notEqual(game.phase, 'GAME_OVER');
    game.next();
  }
  const { captions } = game.hostView().matchup;
  const missing = captions.find((c) => c.missing);
  const winner = captions.find((c) => !c.missing);
  assert.equal(missing.text, 'No caption submitted');
  assert.equal(missing.points, 0);
  assert.equal(winner.points, 200); // half of 3 voters, rounded up
});

// leaderboard and end
function phases(game) {
  const seen = [];
  while (game.phase !== 'UPLOAD') {
    if (game.phase !== 'VOTING' && game.phase !== 'WRITING') seen.push(game.phase);
    game.next();
  }
  return seen;
}

test('leaderboard shows every 5 matchups in long games', () => {
  const { game, players } = started(20);
  writeAll(game, players);
  const seen = phases(game);
  assert.equal(seen.filter((p) => p === 'MATCHUP_REVEAL').length, 20);
  assert.deepEqual(seen.flatMap((p, i) => (p === 'LEADERBOARD' ? [i] : [])), [5, 11, 17, 23]);
});

test('leaderboard shows once, halfway, in short games', () => {
  const { game, players } = started(6);
  writeAll(game, players);
  const seen = phases(game);
  assert.deepEqual(seen.flatMap((p, i) => (p === 'LEADERBOARD' ? [i] : [])), [3, 7]);
});

test('leaderboard lasts 10 seconds', () => {
  const { game, players } = started(6);
  writeAll(game, players);
  while (game.phase !== 'LEADERBOARD') game.next();
  mock.timers.tick(9_999);
  assert.equal(game.phase, 'LEADERBOARD');
  mock.timers.tick(1);
  assert.equal(game.phase, 'VOTING');
});

test('a game with nobody touching anything after writing still reaches the end', () => {
  const { game, players } = started(20);
  writeAll(game, players);
  for (let i = 0; i < 60 * 60; i++) mock.timers.tick(1000);
  assert.equal(game.phase, 'GAME_OVER');
});

test('the gallery lists winning captions, most votes first', () => {
  const { game, players } = started(6);
  writeAll(game, players);
  let n = 0;
  while (game.phase !== 'GAME_OVER') {
    if (game.phase === 'VOTING') {
      const { id } = game.hostView().matchup;
      voters(game, players).slice(0, (n++ % 4) + 1).forEach((p) => game.vote(p.id, id, 'A'));
    }
    game.next();
  }
  const votes = game.hostView().gallery.map((g) => g.votes);
  assert.ok(votes.length >= 6);
  assert.deepEqual(votes, [...votes].sort((a, b) => b - a));
});

test('tied players share a rank', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  while (game.phase !== 'GAME_OVER') game.next();
  assert.deepEqual(game.hostView().players.map((p) => p.rank), [1, 1, 1, 1, 1]);
});

test('play again keeps the players and clears the rest', () => {
  const { game, players } = started(5);
  while (game.phase !== 'GAME_OVER') game.next();
  game.playAgain();
  assert.equal(game.phase, 'LOBBY');
  assert.equal(game.hostView().players.length, 5);
  assert.equal(game.hostView().photoCount, 0);
  assert.equal(game.playerView(players[0].id).score, 0);
});

// kicking
test('kicking in the lobby removes the player and their photo', () => {
  const { game, players } = lobby(5);
  game.kick(players[0].seat);
  assert.equal(game.hostView().players.length, 4);
  assert.equal(game.hostView().photoCount, 4);
  assert.throws(() => game.playerView(players[0].id), /not in this game/);
});

test('kicking mid-game removes their photo and captions from what is left to play', () => {
  const { game, players } = started(6);
  const target = players[0];
  writeAll(game, players);
  const current = game.hostView().matchup.photo;
  game.kick(target.seat);
  while (game.phase !== 'GAME_OVER') {
    const { matchup } = game.hostView();
    if (matchup && matchup.photo !== current) {
      assert.notEqual(matchup.photo, `/photos/${target.name}`);
      assert.ok(!matchup.captions.some((c) => c.text.startsWith(`${target.name} `)));
    }
    game.next();
  }
  assert.ok(!game.hostView().players.some((p) => p.name === target.name));
});

test('kicking the only unfinished writer ends the writing phase', () => {
  const { game, players } = started(6);
  writeAll(game, players, [players[0]]);
  game.kick(players[0].seat);
  assert.notEqual(game.phase, 'WRITING');
});

// reconnect
test('a view always includes the time left', () => {
  const { game, players } = started(5);
  mock.timers.tick(30_000);
  assert.equal(game.playerView(players[0].id).remainingMs, 150_000);
});

// round 2
function toPhase(game, phase) {
  while (game.phase !== phase) {
    assert.notEqual(game.phase, 'GAME_OVER', `never reached ${phase}`);
    game.next();
  }
}

test('after round 1 everyone is asked for a new photo', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  toPhase(game, 'UPLOAD');
  assert.equal(game.hostView().round, 2);
  assert.equal(game.hostView().photoCount, 0);
  assert.equal(game.playerView(players[0].id).photo, null);
});

test('round 2 starts as soon as everyone has sent a photo, and scores carry over', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  const { id } = game.hostView().matchup;
  for (const p of voters(game, players)) game.vote(p.id, id, 'A');
  toPhase(game, 'UPLOAD');
  const total = game.hostView().players.reduce((sum, p) => sum + p.score, 0);
  assert.equal(total, 550);
  players.slice(1).forEach((p) => game.setPhoto(p.id, `/new/${p.name}`));
  assert.equal(game.phase, 'UPLOAD');
  game.setPhoto(players[0].id, '/new/0');
  assert.equal(game.phase, 'WRITING');
  assert.ok(game.matchups.every((m) => m.photo.startsWith('/new/')));
  assert.equal(game.hostView().players.reduce((sum, p) => sum + p.score, 0), total);
});

test('if fewer than 4 send a new photo in time, round 1 photos fill the gap', () => {
  const { game, players } = started(6);
  toPhase(game, 'UPLOAD');
  game.setPhoto(players[0].id, '/new/0');
  mock.timers.tick(179_999);
  assert.equal(game.phase, 'UPLOAD', 'round 2 photos get 3 minutes');
  mock.timers.tick(1);
  assert.equal(game.phase, 'WRITING');
  assert.equal(game.matchups.length, 4);
  assert.equal(game.matchups.filter((m) => m.photo === '/new/0').length, 1);
});

// round 3
function toPick(count = 5) {
  const setup = started(count);
  toPhase(setup.game, 'FINAL_PICK');
  const { game, players } = setup;
  return { ...setup, picker: players.find((p) => game.playerView(p.id).isPicker) };
}

function toFinalVote(count = 5) {
  const setup = toPick(count);
  const { game, players, picker } = setup;
  game.setPhoto(picker.id, '/final');
  game.confirmFinalPhoto(picker.id);
  writeAll(game, players);
  assert.equal(game.phase, 'FINAL_VOTING');
  const { final } = game.hostView();
  const captionOf = (p) => final.captions.find((c) => c.text.startsWith(`${p.name} on`)).id;
  return { ...setup, final, captionOf };
}

test('when nobody votes on photos, the dice pick anyone, whatever the scores', () => {
  const picked = new Set();
  for (let run = 0; run < 60; run++) {
    const { game, players } = started(5);
    players.forEach((p, i) => { p.score = i * 1000; });
    toPhase(game, 'FINAL_ROLL');
    picked.add(game.hostView().picker.name);
    mock.timers.reset();
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  }
  assert.ok(picked.size >= 3, `only ever picked ${[...picked]}`);
  assert.ok(picked.has('Player 4'), 'the leader can be picked too');
});

test('the dice roll for 7 seconds, and phones only find out at the end', () => {
  const { game, players } = started(5);
  toPhase(game, 'FINAL_ROLL');
  assert.equal(game.hostView().round, 3);
  const { picker } = game.hostView();
  assert.ok(picker.name);
  for (const p of players) {
    assert.equal(game.playerView(p.id).isPicker, false);
    assert.equal(game.playerView(p.id).picker, null);
  }
  assert.throws(() => game.setPhoto(players[0].id, '/x'), /started/);
  mock.timers.tick(6_999);
  assert.equal(game.phase, 'FINAL_ROLL');
  mock.timers.tick(1);
  assert.equal(game.phase, 'FINAL_PICK');
  const chosen = players.filter((p) => game.playerView(p.id).isPicker);
  assert.deepEqual(chosen.map((p) => p.name), [picker.name]);
  assert.equal(game.playerView(players[0].id).picker.name, picker.name);
});

test('someone who left is not picked if anyone else can be', () => {
  const { game, players } = started(5);
  players.slice(0, 4).forEach((p) => game.setConnected(p.id, false));
  toPhase(game, 'FINAL_ROLL');
  assert.equal(game.hostView().picker.name, 'Player 4');
});

test('only the picker can send and confirm the final photo', () => {
  const { game, players, picker } = toPick();
  const other = players.find((p) => p !== picker);
  assert.throws(() => game.setPhoto(other.id, '/x'), /picks/);
  assert.throws(() => game.confirmFinalPhoto(picker.id), /photo first/);
  game.setPhoto(picker.id, '/final');
  assert.equal(game.phase, 'FINAL_PICK');
  assert.throws(() => game.confirmFinalPhoto(other.id), /picks/);
  game.confirmFinalPhoto(picker.id);
  assert.equal(game.phase, 'FINAL_WRITING');
});

test('if the picker never picks, an earlier photo is used', () => {
  const { game } = toPick();
  mock.timers.tick(179_999);
  assert.equal(game.phase, 'FINAL_PICK', 'the picker gets 3 minutes');
  mock.timers.tick(1);
  assert.equal(game.phase, 'FINAL_WRITING');
  assert.match(game.matchups[0].photo, /^\/photos\//);
});

test('kicking the picker during the roll rolls again', () => {
  const { game } = started(5);
  toPhase(game, 'FINAL_ROLL');
  const first = game.hostView().picker;
  game.kick(first.seat);
  assert.equal(game.phase, 'FINAL_ROLL');
  assert.notEqual(game.hostView().picker.seat, first.seat);
});

test('kicking the picker hands the job to someone else', () => {
  const { game, picker } = toPick();
  game.kick(picker.seat);
  assert.equal(game.phase, 'FINAL_ROLL', 'the dice roll again');
  assert.notEqual(game.hostView().picker.seat, picker.seat);
});

test('everyone captions the final photo, including the picker', () => {
  const { game, players, picker } = toPick(6);
  game.setPhoto(picker.id, '/final');
  game.confirmFinalPhoto(picker.id);
  assert.equal(game.hostView().finalPhoto, '/final');
  const prompts = players.map((p) => game.playerView(p.id).prompt);
  assert.ok(prompts.every((p) => p.photo === '/final' && p.total === 1));
  writeAll(game, players);
  assert.equal(game.hostView().final.captions.length, 6);
});

test('final captions are anonymous, and you are only told which one is yours', () => {
  const { game, players, final, captionOf } = toFinalVote();
  for (const c of final.captions) assert.deepEqual(Object.keys(c).sort(), ['id', 'number', 'text']);
  assert.equal(game.playerView(players[0].id).final.mine, captionOf(players[0]));
  const others = players.slice(1).map((p) => p.id);
  const view = JSON.stringify(game.playerView(players[0].id));
  assert.ok(!others.some((id) => view.includes(id)));
});

test('5 votes each, stacked or spread, never on your own', () => {
  const { game, players, final, captionOf } = toFinalVote();
  const [a, b, c] = players;
  const cast = (p, votes) => game.castFinalVotes(p.id, final.id, votes, true);
  assert.throws(() => cast(a, { [captionOf(a)]: 1 }), /own/);
  assert.throws(() => cast(a, { [captionOf(b)]: 6 }), /5 votes/);
  assert.throws(() => cast(a, { [captionOf(b)]: 3, [captionOf(c)]: 3 }), /5 votes/);
  assert.throws(() => cast(a, { [captionOf(b)]: -1 }), /votes/);
  assert.throws(() => cast(a, { [captionOf(b)]: 1.5 }), /votes/);
  assert.throws(() => cast(a, { nonsense: 1 }), /caption/);
  assert.throws(() => cast(a, {}), /at least one/);
  cast(a, { [captionOf(b)]: 5 });
  assert.throws(() => cast(a, { [captionOf(c)]: 5 }), /already/);
  assert.equal(game.hostView().voting.cast, 1);
  cast(b, { [captionOf(c)]: 2, [captionOf(a)]: 3 });
});

test('final votes are worth 100 each and decide the order', () => {
  const { game, players, final, captionOf } = toFinalVote();
  const [a, b] = players;
  for (const p of players) {
    game.castFinalVotes(p.id, final.id, { [captionOf(p === a ? b : a)]: 5 }, true);
  }
  assert.equal(game.phase, 'FINAL_REVEAL');
  const { captions } = game.hostView().final;
  assert.deepEqual(captions.slice(0, 2).map((c) => [c.author, c.votes, c.points]), [['Player 0', 20, 2000], ['Player 1', 5, 500]]);
  assert.equal(game.playerView(a.id).score, 2000);
});

test('votes placed but not sent still count when time runs out', () => {
  const { game, players, final, captionOf } = toFinalVote();
  game.castFinalVotes(players[0].id, final.id, { [captionOf(players[1])]: 4 }, false);
  assert.equal(game.hostView().voting.cast, 0);
  assert.deepEqual(game.playerView(players[0].id).final.votes, { [captionOf(players[1])]: 4 });
  mock.timers.tick(90_000);
  assert.equal(game.phase, 'FINAL_REVEAL');
  assert.equal(game.playerView(players[1].id).score, 400);
});

test('kicking during the final vote removes their caption and the votes on it', () => {
  const { game, players, final, captionOf } = toFinalVote();
  const gone = captionOf(players[1]);
  game.castFinalVotes(players[0].id, final.id, { [gone]: 5 }, true);
  game.kick(players[1].seat);
  assert.ok(!game.hostView().final.captions.some((c) => c.id === gone));
  assert.deepEqual(game.playerView(players[0].id).final.votes, {});
  assert.equal(game.playerView(players[0].id).final.sent, false);
});

test('the final photo leads the gallery, followed by both rounds', () => {
  const { game, players } = started(4);
  writeAll(game, players);
  toPhase(game, 'UPLOAD');
  players.forEach((p) => game.setPhoto(p.id, `/new/${p.name}`));
  writeAll(game, players);
  toPhase(game, 'FINAL_PICK');
  const picker = players.find((p) => game.playerView(p.id).isPicker);
  game.setPhoto(picker.id, '/final');
  game.confirmFinalPhoto(picker.id);
  writeAll(game, players);
  toPhase(game, 'GAME_OVER');
  const { gallery } = game.hostView();
  assert.equal(gallery.length, 9);
  assert.equal(gallery[0].photo, '/final');
});

test('the game survives being kicked down to nobody in any phase', () => {
  for (const phase of ['WRITING', 'VOTING', 'LEADERBOARD', 'UPLOAD', 'PHOTO_VOTING', 'PHOTO_REVEAL', 'FINAL_ROLL', 'FINAL_PICK', 'FINAL_WRITING', 'FINAL_VOTING', 'FINAL_REVEAL']) {
    const { game, players } = started(4);
    for (let i = 0; game.phase !== phase && i < 100; i++) {
      if (game.phase === 'WRITING' || game.phase === 'FINAL_WRITING') writeAll(game, players);
      else game.next();
    }
    assert.equal(game.phase, phase);
    for (const p of players) game.kick(p.seat);
    for (let i = 0; i < 30 && game.phase !== 'GAME_OVER'; i++) game.next();
    assert.equal(game.phase, 'GAME_OVER', `stuck after ${phase}`);
  }
});

// who sent the photo
test('the photo owner stays hidden while voting and is revealed with the winner', () => {
  const { game, players } = started(5);
  writeAll(game, players);
  assert.equal(game.hostView().matchup.owner, undefined);
  assert.equal(game.playerView(players[0].id).matchup.owner, undefined);
  const { photo } = game.hostView().matchup;
  const owner = players.find((p) => game.playerView(p.id).photo === photo);
  game.next();
  assert.equal(game.phase, 'MATCHUP_REVEAL');
  assert.deepEqual(game.hostView().matchup.owner, { name: owner.name, character: owner.character });
  assert.equal(game.playerView(players[1].id).matchup.owner.name, owner.name);
});

test('a photo owner who was kicked is still named at the reveal', () => {
  const { game, players } = started(6);
  writeAll(game, players);
  const { photo } = game.hostView().matchup;
  const owner = players.find((p) => game.playerView(p.id).photo === photo);
  const author = game.matchups[game.current].captions[0].playerId;
  if (owner.id !== author) {
    game.next();
    game.kick(owner.seat);
    assert.equal(game.hostView().matchup.owner.name, owner.name);
  }
});

test('the final photo owner is hidden during voting and named at the reveal', () => {
  const { game, picker, final } = toFinalVote();
  assert.equal(final.owner, undefined);
  game.next();
  assert.equal(game.hostView().final.owner.name, picker.name);
});

test('when the picker runs out of time, the earlier photo is credited to whoever sent it', () => {
  const { game, players } = toPick();
  mock.timers.tick(180_000);
  writeAll(game, players);
  game.next();
  const { owner, photo } = game.hostView().final;
  assert.equal(`/photos/${owner.name}`, photo);
});

test('the gallery says who sent each photo', () => {
  const { game, players } = started(4);
  writeAll(game, players);
  toPhase(game, 'GAME_OVER');
  for (const g of game.hostView().gallery) assert.equal(g.photo, `/photos/${g.owner}`);
});

// favorite photo vote, between rounds 2 and 3
function toPhotoVote(count = 5) {
  const setup = started(count);
  const { game, players } = setup;
  writeAll(game, players);
  toPhase(game, 'UPLOAD');
  players.forEach((p) => game.setPhoto(p.id, `/new/${p.name}`));
  writeAll(game, players);
  toPhase(game, 'PHOTO_VOTING');
  const box = game.hostView().photoVote;
  const photoOf = (url) => box.photos.find((x) => x.photo === url).id;
  const give = (p, url, n, send = true) => game.castVotes(p.id, box.id, { [photoOf(url)]: n }, send);
  return { ...setup, box, photoOf, give };
}

test('after round 2, everyone votes on every photo sent so far, without knowing whose it is', () => {
  const { game, players, box, photoOf } = toPhotoVote();
  assert.equal(box.photos.length, 10);
  for (const x of box.photos) assert.deepEqual(Object.keys(x).sort(), ['id', 'number', 'photo']);
  const mine = game.playerView(players[0].id).photoVote.mine.sort();
  assert.deepEqual(mine, [photoOf('/photos/Player 0'), photoOf('/new/Player 0')].sort());
  assert.equal(game.hostView().voting.total, 5);
});

test('5 photo votes each, stacked or spread, never on your own photo', () => {
  const { game, players, box, photoOf, give } = toPhotoVote();
  const [a] = players;
  assert.throws(() => give(a, '/new/Player 0', 1), /own/);
  assert.throws(() => give(a, '/new/Player 1', 6), /5 votes/);
  game.castVotes(a.id, box.id, { [photoOf('/new/Player 1')]: 2, [photoOf('/photos/Player 2')]: 3 }, true);
  assert.throws(() => give(a, '/new/Player 1', 1), /already/);
  assert.equal(game.hostView().voting.cast, 1);
});

test('each photo vote is worth 100 points to whoever sent it, and the winner picks the final photo', () => {
  const { game, players, give } = toPhotoVote();
  const before = game.playerView(players[1].id).score;
  for (const p of players) give(p, p === players[1] ? '/new/Player 0' : '/new/Player 1', 5);
  assert.equal(game.phase, 'PHOTO_REVEAL');
  const [top] = game.hostView().photoVote.photos;
  assert.deepEqual([top.owner, top.votes, top.points], ['Player 1', 20, 2000]);
  assert.equal(game.playerView(players[1].id).score, before + 2000);
  mock.timers.tick(9_999);
  assert.equal(game.phase, 'PHOTO_REVEAL');
  mock.timers.tick(1);
  assert.equal(game.phase, 'FINAL_PICK', 'no dice when there is a clear winner');
  assert.equal(game.playerView(players[1].id).isPicker, true);
  assert.equal(game.hostView().pickedBy, 'vote');
});

test('a tie for most votes goes to a dice roll between only the tied players', () => {
  const { game, players, give } = toPhotoVote();
  const [p0, p1, p2, p3, p4] = players;
  give(p2, '/new/Player 0', 5);
  give(p3, '/new/Player 0', 5);
  give(p0, '/new/Player 1', 5);
  give(p4, '/new/Player 1', 5);
  give(p1, '/new/Player 2', 5);
  assert.equal(game.hostView().photoVote.tie, true);
  mock.timers.tick(10_000);
  assert.equal(game.phase, 'FINAL_ROLL');
  assert.deepEqual(game.hostView().rollPool.map((p) => p.name).sort(), ['Player 0', 'Player 1']);
  assert.ok(['Player 0', 'Player 1'].includes(game.hostView().picker.name));
  assert.equal(game.hostView().pickedBy, 'dice');
});

test('photo votes placed but not sent still count when time runs out', () => {
  const { game, players, give } = toPhotoVote();
  give(players[0], '/photos/Player 3', 3, false);
  mock.timers.tick(90_000);
  assert.equal(game.phase, 'PHOTO_REVEAL');
  const top = game.hostView().photoVote.photos[0];
  assert.deepEqual([top.owner, top.votes], ['Player 3', 3]);
});

test('kicking someone during the photo vote removes their photos and gives back votes on them', () => {
  const { game, players, give } = toPhotoVote();
  give(players[0], '/new/Player 1', 5);
  game.kick(players[1].seat);
  assert.equal(game.hostView().photoVote.photos.length, 8);
  assert.deepEqual(game.playerView(players[0].id).photoVote.votes, {});
  assert.equal(game.playerView(players[0].id).photoVote.sent, false);
});
