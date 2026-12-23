import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignPhotos } from '../server/matchmaking.js';

function check(playerCount, photoCount) {
  const players = Array.from({ length: playerCount }, (_, i) => `p${i}`);
  const owners = players.slice(0, photoCount);
  const pairs = assignPhotos(owners, players);
  const load = Object.fromEntries(players.map((p) => [p, 0]));

  assert.deepEqual(pairs.map((p) => p.owner).sort(), [...owners].sort());
  for (const { owner, writers } of pairs) {
    assert.equal(new Set(writers).size, 2, 'two different writers');
    assert.ok(!writers.includes(owner), 'nobody captions their own photo');
    for (const w of writers) load[w]++;
  }
  const counts = Object.values(load);
  assert.ok(Math.max(...counts) <= 2, 'at most 2 photos each');
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, 'work is spread evenly');
}

test('assignments are valid for every player/photo count from 4 to 20', () => {
  for (let players = 4; players <= 20; players++) {
    for (let photos = 4; photos <= players; photos++) {
      for (let run = 0; run < 100; run++) check(players, photos);
    }
  }
});
