export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Gives every photo two writers who aren't its owner. Needs at least 4 photos.
export function assignPhotos(owners, players) {
  // Deal players out like two shuffled decks, two per photo, so the work is
  // spread evenly and nobody gets more than 2.
  const first = shuffle(players);
  const second = shuffle(players);
  // If a pair straddles the two decks, it can't be the same person twice.
  if (second[0] === first.at(-1)) second.push(second.shift());
  const deck = [...first, ...second];

  const pairs = shuffle(owners).map((owner, i) => ({
    owner,
    writers: [deck[2 * i], deck[2 * i + 1]],
  }));

  // If someone was dealt their own photo, trade photos with another pair.
  // At most 2 other pairs can be a bad trade, so with 4+ photos one always works.
  for (const pair of pairs) {
    if (!pair.writers.includes(pair.owner)) continue;
    const swap = pairs.find(
      (other) => !pair.writers.includes(other.owner) && !other.writers.includes(pair.owner)
    );
    [pair.owner, swap.owner] = [swap.owner, pair.owner];
  }
  return pairs;
}
