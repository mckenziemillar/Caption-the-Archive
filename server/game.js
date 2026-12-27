import { randomUUID } from 'node:crypto';
import { assignPhotos, shuffle } from './matchmaking.js';

export const MAX_PLAYERS = 20;
export const MIN_PHOTOS = 4;
export const MAX_CAPTION = 120;
export const MAX_NAME = 16;

export const FINAL_VOTES = 5;

export const DURATIONS = {
  WRITING: 180_000,
  VOTING: 30_000,
  MATCHUP_REVEAL: 8_000,
  LEADERBOARD: 10_000,
  UPLOAD: 180_000,
  PHOTO_VOTING: 90_000,
  PHOTO_REVEAL: 10_000,
  FINAL_ROLL: 7_000,
  FINAL_PICK: 180_000,
  FINAL_WRITING: 90_000,
  FINAL_VOTING: 90_000,
  FINAL_REVEAL: 20_000,
};

// Rounds 1 and 2:  LOBBY or UPLOAD > WRITING > (VOTING > MATCHUP_REVEAL)... > LEADERBOARD
// Photo vote:      PHOTO_VOTING > PHOTO_REVEAL (the winner's sender picks the round 3 photo)
// Round 3:         FINAL_ROLL (only on a tie) > FINAL_PICK > FINAL_WRITING > FINAL_VOTING > FINAL_REVEAL > GAME_OVER

// An error whose message is safe to show to the player.
export class GameError extends Error {}

export class Game {
  constructor(roomCode, { onChange = () => {}, durations = DURATIONS } = {}) {
    this.roomCode = roomCode;
    this.onChange = onChange;
    this.durations = { ...DURATIONS, ...durations };
    this.players = new Map();
    this.nextSeat = 1;
    this.reset();
  }

  reset() {
    clearTimeout(this.timer);
    this.phase = 'LOBBY';
    this.endsAt = null;
    this.round = 1;
    this.roundOver = false;
    this.matchups = []; // this round only
    this.history = []; // finished matchups, for the gallery
    this.current = -1;
    this.played = 0;
    this.pickerId = null;
    this.pickedBy = null;
    this.rollPool = [];
    this.photoVote = null;
    for (const p of this.players.values()) {
      p.photo = null;
      p.lastPhoto = null;
      p.score = 0;
    }
  }

  // ---- players ----

  // `id` is the player's secret. Everyone else only ever sees `seat`.
  addPlayer(rawName) {
    if (this.phase !== 'LOBBY') throw new GameError('This game has already started.');
    if (this.players.size >= MAX_PLAYERS) throw new GameError('This room is full (20 players).');
    const name = String(rawName ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
    if (!name) throw new GameError('Enter a name.');
    for (const p of this.players.values()) {
      if (p.name.toLowerCase() === name.toLowerCase()) {
        throw new GameError('That name is taken. Try another.');
      }
    }
    const taken = [...this.players.values()].map((p) => p.character);
    const free = Array.from({ length: MAX_PLAYERS }, (_, i) => i).filter((i) => !taken.includes(i));
    const player = {
      id: randomUUID(), seat: this.nextSeat++, name, character: shuffle(free)[0],
      photo: null, lastPhoto: null, score: 0, connected: false,
    };
    this.players.set(player.id, player);
    this.onChange();
    return player;
  }

  getPlayer(id) {
    const player = this.players.get(id);
    if (!player) throw new GameError('You are not in this game.');
    return player;
  }

  setConnected(id, connected) {
    const player = this.players.get(id);
    if (!player || player.connected === connected) return;
    player.connected = connected;
    if (!this.endVotingIfDone()) this.onChange();
  }

  setPhoto(id, url) {
    const player = this.getPlayer(id);
    if (this.phase === 'FINAL_PICK') this.mustBePicker(id);
    else if (this.phase !== 'LOBBY' && this.phase !== 'UPLOAD') throw new GameError('This round has already started.');
    player.photo = url;
    if (this.phase === 'UPLOAD' && this.everyoneSentAPhoto()) this.next();
    else this.onChange();
  }

  everyoneSentAPhoto() {
    const players = [...this.players.values()];
    return players.length >= MIN_PHOTOS && players.every((p) => p.photo);
  }

  // Returns the removed player so the caller can disconnect them.
  kick(seat) {
    const player = [...this.players.values()].find((p) => p.seat === seat);
    if (!player) throw new GameError('That player has already left.');
    this.players.delete(player.id);

    const onScreen = this.matchups[this.current];
    const upcoming = this.isFinal() ? [] : this.matchups.slice(this.current + 1);
    for (const m of upcoming) {
      if (m.ownerId === player.id) m.removed = true;
      for (const c of m.captions) if (c.playerId === player.id) c.text = null;
    }
    if (this.phase === 'FINAL_WRITING' || this.phase === 'FINAL_VOTING') this.removeFromFinal(player.id);
    if (this.phase === 'PHOTO_VOTING') this.photoVote.photos = this.dropVotesFor(this.photoBox(), player.id);

    if (this.isWriting() && this.everyoneFinishedWriting()) this.next();
    else if (this.phase === 'UPLOAD' && this.everyoneSentAPhoto()) this.next();
    else if ((this.phase === 'FINAL_ROLL' || this.phase === 'FINAL_PICK') && this.pickerId === player.id) {
      this.rollForPicker(this.rollPool.filter((id) => id !== player.id));
    }
    else if (this.phase === 'VOTING' && onScreen.ownerId === player.id) {
      onScreen.removed = true;
      this.nextMatchup();
    } else if (!this.endVotingIfDone()) this.onChange();
    return player;
  }

  // ---- phases ----

  setPhase(phase) {
    clearTimeout(this.timer);
    this.phase = phase;
    const ms = this.durations[phase];
    this.endsAt = ms ? Date.now() + ms : null;
    if (ms) this.timer = setTimeout(() => this.next(), ms);
    this.onChange();
  }

  start() {
    if (this.phase !== 'LOBBY') throw new GameError('This game has already started.');
    if (this.photoOwners().length < MIN_PHOTOS) throw new GameError('You need at least 4 photos to start.');
    this.startRound();
  }

  photoOwners() {
    return [...this.players.values()].filter((p) => p.photo);
  }

  // Round 2 begins by asking everyone for another photo.
  startUpload() {
    this.round = 2;
    this.roundOver = false;
    this.matchups = [];
    for (const p of this.players.values()) {
      p.lastPhoto = p.photo;
      p.photo = null;
    }
    this.setPhase('UPLOAD');
  }

  startRound() {
    // Not enough new photos? Bring back some from round 1 so there's a game to play.
    const spare = shuffle([...this.players.values()].filter((p) => !p.photo && p.lastPhoto));
    while (this.photoOwners().length < MIN_PHOTOS && spare.length > 0) {
      const p = spare.pop();
      p.photo = p.lastPhoto;
    }
    const owners = this.photoOwners();
    if (owners.length < MIN_PHOTOS) return this.startPhotoVote(); // too many people left
    this.current = -1;
    this.played = 0;

    const pairs = assignPhotos(owners.map((p) => p.id), [...this.players.keys()]);
    this.matchups = shuffle(pairs).map(({ owner, writers }) => ({
      id: randomUUID(),
      ownerId: owner,
      owner: this.credit(owner),
      photo: this.players.get(owner).photo,
      removed: false,
      // Order here decides who is A and who is B, so shuffle it.
      captions: shuffle(writers).map((playerId) => this.newCaption(playerId)),
      votes: new Map(),
    }));
    this.setPhase('WRITING');
  }

  // Saved when the round starts, so it still works if they're kicked later.
  credit(playerId) {
    const { name, character } = this.players.get(playerId);
    return { name, character };
  }

  newCaption(playerId) {
    const { name, character } = this.players.get(playerId);
    return { id: randomUUID(), playerId, author: name, character, text: null, draft: '', votes: 0, points: 0 };
  }

  // Ends the current phase. Called by the timer, by the host's skip button,
  // and when everyone is done early.
  next() {
    switch (this.phase) {
      case 'WRITING':
        this.collectDrafts();
        return this.nextMatchup();
      case 'VOTING':
        return this.reveal();
      case 'MATCHUP_REVEAL':
        return this.leaderboardIsDue() ? this.setPhase('LEADERBOARD') : this.nextMatchup();
      case 'LEADERBOARD':
        if (!this.roundOver) return this.nextMatchup();
        return this.round === 1 ? this.startUpload() : this.startPhotoVote();
      case 'PHOTO_VOTING':
        return this.revealPhotos();
      case 'PHOTO_REVEAL':
        return this.pickWinner();
      case 'UPLOAD':
        return this.startRound();
      case 'FINAL_ROLL':
        return this.setPhase('FINAL_PICK');
      case 'FINAL_PICK':
        return this.startFinalWriting();
      case 'FINAL_WRITING':
        this.collectDrafts();
        return this.startFinalVoting();
      case 'FINAL_VOTING':
        return this.revealFinal();
      case 'FINAL_REVEAL':
        return this.setPhase('GAME_OVER');
      default:
        throw new GameError('There is nothing to skip right now.');
    }
  }

  collectDrafts() {
    for (const c of this.matchups.flatMap((m) => m.captions)) {
      if (c.text === null && this.players.has(c.playerId)) c.text = c.draft.trim() || null;
    }
  }

  playable() {
    return this.matchups.filter((m) => !m.removed && m.captions.some((c) => c.text));
  }

  nextMatchup() {
    const playable = this.playable();
    this.current = this.matchups.findIndex((m, i) => i > this.current && playable.includes(m));
    if (this.current === -1) {
      this.current = this.matchups.length;
      this.history.push(...playable);
      this.roundOver = true;
      this.setPhase('LEADERBOARD');
      return;
    }
    const missing = this.matchups[this.current].captions.some((c) => !c.text);
    if (missing) this.reveal();
    else this.setPhase('VOTING');
  }

  leaderboardIsDue() {
    const total = this.playable().length;
    if (this.played >= total) return false; // the end-of-round one is next anyway
    return total < 10 ? this.played === Math.ceil(total / 2) : this.played % 5 === 0;
  }

  playAgain() {
    if (this.phase !== 'GAME_OVER') throw new GameError('Finish this game first.');
    this.reset();
    this.onChange();
  }

  // ---- round 3: one photo, everyone captions it, 5 votes each ----

  // The final photo is stored as a single matchup with one caption per player,
  // so writing works exactly like it does in the other rounds.

  isFinal() {
    return this.phase.startsWith('FINAL_');
  }

  // ---- favorite photo vote: 5 votes each, the winner's sender picks the round 3 photo ----

  startPhotoVote() {
    this.round = 3;
    this.roundOver = false;
    this.matchups = [];
    this.current = -1;
    this.pickerId = null;
    for (const p of this.players.values()) {
      p.lastPhoto = p.photo ?? p.lastPhoto;
      p.photo = null;
    }
    // Every photo played so far, once each. Round 2 can reuse round 1 photos.
    const photos = [];
    for (const m of this.history) {
      if (photos.some((x) => x.photo === m.photo) || !this.players.has(m.ownerId)) continue;
      photos.push({ id: randomUUID(), playerId: m.ownerId, photo: m.photo, owner: m.owner, votes: 0, points: 0 });
    }
    shuffle(photos).forEach((x, i) => { x.number = i + 1; });
    photos.sort((a, b) => a.number - b.number);
    this.photoVote = { id: randomUUID(), photos, ballots: new Map(), winners: [] };
    if (photos.length < 2 || this.voters(this.photoBox()).length === 0) return this.rollForPicker();
    this.setPhase('PHOTO_VOTING');
  }

  revealPhotos() {
    const { photos } = this.photoVote;
    this.tally(this.photoBox());
    photos.sort((a, b) => b.votes - a.votes);
    const top = photos[0]?.votes;
    const owners = photos.filter((x) => x.votes === top).map((x) => x.playerId);
    this.photoVote.winners = [...new Set(owners)];
    this.setPhase('PHOTO_REVEAL');
  }

  pickWinner() {
    const winners = this.photoVote.winners.filter((id) => this.players.has(id));
    if (winners.length !== 1) return this.rollForPicker(winners);
    this.pickerId = winners[0];
    this.pickedBy = 'vote';
    this.rollPool = winners;
    this.setPhase('FINAL_PICK');
  }

  // Only used for ties. Picks from `pool` (player ids), or from everyone if it's empty.
  rollForPicker(pool = []) {
    const players = [...this.players.values()];
    const candidates = pool.length > 0 ? players.filter((p) => pool.includes(p.id)) : players;
    const here = candidates.filter((p) => p.connected);
    const choices = here.length > 0 ? here : candidates;
    if (choices.length === 0) return this.setPhase('GAME_OVER');
    this.rollPool = candidates.map((p) => p.id);
    this.pickerId = shuffle(choices)[0].id;
    this.pickedBy = 'dice';
    this.setPhase('FINAL_ROLL');
  }

  mustBePicker(id) {
    const picker = this.players.get(this.pickerId);
    if (id !== this.pickerId) throw new GameError(`${picker.name} picks this photo.`);
  }

  confirmFinalPhoto(id) {
    const player = this.getPlayer(id);
    if (this.phase !== 'FINAL_PICK') throw new GameError('The photo is already picked.');
    this.mustBePicker(id);
    if (!player.photo) throw new GameError('Choose a photo first.');
    this.next();
  }

  startFinalWriting() {
    // If the picker sent nothing, use someone's earlier photo instead.
    const picker = this.players.get(this.pickerId);
    const backup = shuffle([...this.players.values()].filter((p) => p.lastPhoto))[0];
    const owner = picker?.photo ? picker : backup;
    if (!owner) return this.setPhase('GAME_OVER');
    this.matchups = [{
      id: randomUUID(),
      ownerId: owner.id,
      owner: this.credit(owner.id),
      photo: owner.photo ?? owner.lastPhoto,
      removed: false,
      isFinal: true,
      captions: shuffle([...this.players.keys()]).map((id) => this.newCaption(id)),
      ballots: new Map(), // player id > { votes: { captionId: count }, sent }
    }];
    this.setPhase('FINAL_WRITING');
  }

  startFinalVoting() {
    const final = this.matchups[0];
    final.captions = final.captions.filter((c) => c.text);
    if (final.captions.length === 0) return this.setPhase('GAME_OVER');
    this.history.push(final);
    if (final.captions.length === 1) return this.revealFinal(); // nothing to choose between
    this.setPhase('FINAL_VOTING');
  }

  // A vote box is a list of entries (captions or photos), each owned by a player,
  // and everyone's ballots. The photo vote and the final caption vote both use one.
  photoBox() {
    const { id, photos, ballots } = this.photoVote;
    return { id, entries: photos, ballots, what: 'photo' };
  }

  finalBox() {
    const { id, captions, ballots } = this.matchups[0];
    return { id, entries: captions, ballots, what: 'caption' };
  }

  openBox() {
    if (this.phase === 'PHOTO_VOTING') return this.photoBox();
    if (this.phase === 'FINAL_VOTING') return this.finalBox();
    return null;
  }

  voters(box) {
    return [...this.players.values()].filter((p) => box.entries.some((e) => e.playerId !== p.id));
  }

  finalVoters() {
    return this.voters(this.finalBox());
  }

  // Replaces this player's votes. `send` locks them in. Anything placed but not
  // sent still counts when the timer runs out.
  castVotes(playerId, boxId, votes, send) {
    this.getPlayer(playerId);
    const box = this.openBox();
    if (!box || box.id !== boxId) throw new GameError('Voting is closed.');
    if (box.ballots.get(playerId)?.sent) throw new GameError('You already voted.');

    const clean = {};
    let total = 0;
    for (const [entryId, count] of Object.entries(votes ?? {})) {
      const entry = box.entries.find((e) => e.id === entryId);
      if (!entry) throw new GameError(`That ${box.what} is gone. Try again.`);
      if (!Number.isInteger(count) || count < 0) throw new GameError("Those votes don't add up.");
      if (count === 0) continue;
      if (entry.playerId === playerId) throw new GameError(`You can't vote for your own ${box.what}.`);
      clean[entryId] = count;
      total += count;
    }
    if (total > FINAL_VOTES) throw new GameError(`You only have ${FINAL_VOTES} votes.`);
    if (send && total === 0) throw new GameError('Give out at least one vote.');

    box.ballots.set(playerId, { votes: clean, sent: Boolean(send) });
    if (send && !this.endVotingIfDone()) this.onChange();
  }

  castFinalVotes(...args) {
    this.castVotes(...args);
  }

  votesSent(box) {
    return [...box.ballots.values()].filter((b) => b.sent).length;
  }

  // Removes a player's entries and ballot. Anyone who voted for those entries
  // gets the votes back. Returns the entries that are left.
  dropVotesFor(box, playerId) {
    const gone = box.entries.filter((e) => e.playerId === playerId).map((e) => e.id);
    box.ballots.delete(playerId);
    for (const ballot of box.ballots.values()) {
      if (!gone.some((id) => ballot.votes[id])) continue;
      for (const id of gone) delete ballot.votes[id];
      ballot.sent = false;
    }
    return box.entries.filter((e) => !gone.includes(e.id));
  }

  removeFromFinal(playerId) {
    this.matchups[0].captions = this.dropVotesFor(this.finalBox(), playerId);
  }

  // 100 points a vote, to whoever owns the entry.
  tally(box) {
    for (const e of box.entries) {
      for (const ballot of box.ballots.values()) e.votes += ballot.votes[e.id] ?? 0;
      e.points = e.votes * 100;
    }
    if (box.what === 'caption' && box.entries.length === 1) box.entries[0].points = FINAL_VOTES * 100;
    for (const e of box.entries) {
      const owner = this.players.get(e.playerId);
      if (owner) owner.score += e.points;
    }
  }

  revealFinal() {
    this.tally(this.finalBox());
    this.setPhase('FINAL_REVEAL');
  }

  photoVoteView() {
    if (this.phase !== 'PHOTO_VOTING' && this.phase !== 'PHOTO_REVEAL') return null;
    const { id, photos, winners } = this.photoVote;
    const shown = photos.map((x) => ({ id: x.id, number: x.number, photo: x.photo }));
    if (this.phase === 'PHOTO_VOTING') return { id, votesEach: FINAL_VOTES, photos: shown };
    shown.forEach((view, i) => {
      const { owner, votes, points } = photos[i];
      Object.assign(view, { owner: owner.name, character: owner.character, votes, points });
    });
    return { id, votesEach: FINAL_VOTES, photos: shown, tie: winners.length > 1 };
  }

  finalView() {
    if (this.phase !== 'FINAL_VOTING' && this.phase !== 'FINAL_REVEAL') return null;
    const final = this.matchups[0];
    const captions = final.captions.map((c, i) => ({ id: c.id, number: i + 1, text: c.text }));
    if (this.phase === 'FINAL_REVEAL') {
      captions.forEach((view, i) => {
        const { author, character, votes, points } = final.captions[i];
        Object.assign(view, { author, character, votes, points });
      });
      captions.sort((a, b) => b.points - a.points);
    }
    const owner = this.phase === 'FINAL_REVEAL' ? final.owner : undefined;
    return { id: final.id, photo: final.photo, owner, votesEach: FINAL_VOTES, captions };
  }

  // ---- writing ----

  isWriting() {
    return this.phase === 'WRITING' || this.phase === 'FINAL_WRITING';
  }

  assignmentsFor(id) {
    return this.matchups.flatMap((m) =>
      m.captions.filter((c) => c.playerId === id).map((caption) => ({ matchup: m, caption }))
    );
  }

  writers() {
    return [...this.players.keys()].filter((id) => this.assignmentsFor(id).length > 0);
  }

  finishedWriters() {
    return this.writers().filter((id) =>
      this.assignmentsFor(id).every((a) => a.caption.text || a.matchup.removed)
    );
  }

  everyoneFinishedWriting() {
    return this.finishedWriters().length === this.writers().length;
  }

  findOpenCaption(playerId, matchupId) {
    this.getPlayer(playerId);
    if (!this.isWriting()) throw new GameError('Writing is closed.');
    const found = this.assignmentsFor(playerId).find((a) => a.matchup.id === matchupId);
    if (!found) throw new GameError('That photo is not yours to caption.');
    if (found.caption.text) throw new GameError('You already captioned this photo.');
    return found.caption;
  }

  // Kept so a half-typed caption survives a refresh and still counts at 0:00.
  saveDraft(playerId, matchupId, text) {
    this.findOpenCaption(playerId, matchupId).draft = cleanCaption(text);
  }

  submitCaption(playerId, matchupId, rawText) {
    const caption = this.findOpenCaption(playerId, matchupId);
    const text = cleanCaption(rawText).trim();
    if (!text) throw new GameError('Write a caption first.');
    caption.text = text;
    if (this.everyoneFinishedWriting()) this.next();
    else this.onChange();
  }

  // ---- voting ----

  eligibleVoters(matchup) {
    const authors = matchup.captions.map((c) => c.playerId);
    return [...this.players.values()].filter((p) => !authors.includes(p.id));
  }

  vote(playerId, matchupId, choice) {
    this.getPlayer(playerId);
    const matchup = this.matchups[this.current];
    if (this.phase !== 'VOTING' || matchup.id !== matchupId) {
      throw new GameError('Voting is closed for that photo.');
    }
    if (matchup.captions.some((c) => c.playerId === playerId)) {
      throw new GameError("You can't vote on your own caption.");
    }
    if (choice !== 'A' && choice !== 'B') throw new GameError('Pick A or B.');
    if (matchup.votes.has(playerId)) throw new GameError('You already voted.');
    matchup.votes.set(playerId, choice);
    if (!this.endVotingIfDone()) this.onChange();
  }

  endVotingIfDone() {
    const box = this.openBox();
    if (box) {
      const waiting = this.voters(box).some((p) => p.connected && !box.ballots.get(p.id)?.sent);
      if (waiting || this.votesSent(box) === 0) return false;
      if (box.what === 'photo') this.revealPhotos();
      else this.revealFinal();
      return true;
    }
    if (this.phase !== 'VOTING') return false;
    const matchup = this.matchups[this.current];
    const waitingOn = this.eligibleVoters(matchup).filter(
      (p) => p.connected && !matchup.votes.has(p.id)
    );
    // With no votes at all, let the timer run: everyone may just be reconnecting.
    if (waitingOn.length > 0 || matchup.votes.size === 0) return false;
    this.reveal();
    return true;
  }

  reveal() {
    const matchup = this.matchups[this.current];
    const [a, b] = matchup.captions;
    matchup.walkover = !a.text || !b.text;

    if (matchup.walkover) {
      // Worth an average matchup: half the votes that could have been cast.
      (a.text ? a : b).points = 100 * Math.ceil(this.eligibleVoters(matchup).length / 2);
    } else {
      const total = matchup.votes.size;
      matchup.captions.forEach((c, i) => {
        c.votes = [...matchup.votes.values()].filter((v) => v === 'AB'[i]).length;
        c.sweep = total > 0 && c.votes === total;
        c.points = c.votes * 100 + (c.sweep ? 250 : 0);
      });
    }
    for (const c of matchup.captions) {
      const author = this.players.get(c.playerId);
      if (author) author.score += c.points;
    }
    this.played++;
    this.setPhase('MATCHUP_REVEAL');
  }

  // ---- what each screen is allowed to see ----

  standings() {
    const sorted = [...this.players.values()].sort((a, b) => b.score - a.score || a.seat - b.seat);
    return sorted.map((p) => ({
      seat: p.seat,
      name: p.name,
      character: p.character,
      score: p.score,
      rank: sorted.findIndex((other) => other.score === p.score) + 1,
      hasPhoto: Boolean(p.photo),
      connected: p.connected,
    }));
  }

  matchupView() {
    if (this.phase !== 'VOTING' && this.phase !== 'MATCHUP_REVEAL') return null;
    const m = this.matchups[this.current];
    const base = { id: m.id, photo: m.photo, number: this.matchupNumber(), total: this.playable().length };
    if (this.phase === 'VOTING') {
      return { ...base, captions: m.captions.map((c, i) => ({ label: 'AB'[i], text: c.text })) };
    }
    const total = m.votes.size;
    return {
      ...base,
      owner: m.owner, // kept secret until now
      walkover: m.walkover,
      captions: m.captions.map((c, i) => ({
        label: 'AB'[i],
        text: c.text ?? 'No caption submitted',
        missing: !c.text,
        author: c.author,
        character: c.character,
        votes: c.votes,
        percent: total ? Math.round((100 * c.votes) / total) : 0,
        sweep: Boolean(c.sweep),
        points: c.points,
      })),
    };
  }

  matchupNumber() {
    return this.phase === 'VOTING' ? this.played + 1 : this.played;
  }

  gallery() {
    if (this.phase !== 'GAME_OVER') return null;
    return this.history
      .filter((m) => m.captions.length > 0)
      .map((m) => {
        const best = Math.max(...m.captions.map((c) => c.points));
        const winner = m.captions.find((c) => c.text && c.points === best);
        return { id: m.id, photo: m.photo, caption: winner.text, author: winner.author, character: winner.character, owner: m.owner.name, votes: winner.votes, isFinal: Boolean(m.isFinal) };
      })
      .sort((a, b) => b.isFinal - a.isFinal || b.votes - a.votes);
  }

  baseView() {
    return {
      roomCode: this.roomCode,
      phase: this.phase,
      round: this.round,
      roundOver: this.roundOver,
      remainingMs: this.endsAt ? Math.max(0, this.endsAt - Date.now()) : null,
      durationMs: this.durations[this.phase] ?? null,
      matchup: this.matchupView(),
      final: this.finalView(),
      photoVote: this.photoVoteView(),
      picker: this.pickerView(),
      pickedBy: this.pickerId ? this.pickedBy : null,
    };
  }

  pickerView(id = this.pickerId) {
    const picker = this.players.get(id);
    if (this.round !== 3 || !picker) return null;
    return { seat: picker.seat, name: picker.name, character: picker.character };
  }

  votingProgress() {
    if (this.phase === 'VOTING') {
      const matchup = this.matchups[this.current];
      return { cast: matchup.votes.size, total: this.eligibleVoters(matchup).length };
    }
    const box = this.openBox();
    if (box) return { cast: this.votesSent(box), total: this.voters(box).length };
    return null;
  }

  hostView() {
    const players = this.standings();
    if (this.isWriting()) {
      const writing = this.writers().filter((id) => !this.finishedWriters().includes(id));
      const busySeats = writing.map((id) => this.players.get(id).seat);
      for (const p of players) p.done = !busySeats.includes(p.seat);
    }
    return {
      ...this.baseView(),
      players,
      photoCount: players.filter((p) => p.hasPhoto).length,
      minPhotos: MIN_PHOTOS,
      maxPlayers: MAX_PLAYERS,
      writing: this.isWriting()
        ? { finished: this.finishedWriters().length, total: this.writers().length }
        : null,
      voting: this.votingProgress(),
      rollPool: this.phase === 'FINAL_ROLL'
        ? this.rollPool.filter((id) => this.players.has(id)).map((id) => this.pickerView(id))
        : null,
      finalPhoto: this.phase === 'FINAL_WRITING' ? this.matchups[0].photo : null,
      gallery: this.gallery(),
    };
  }

  playerView(id) {
    const player = this.getPlayer(id);
    const standing = this.standings().find((p) => p.seat === player.seat);
    const view = {
      ...this.baseView(),
      name: player.name,
      character: player.character,
      photo: player.photo,
      score: player.score,
      rank: standing.rank,
      playerCount: this.players.size,
      prompt: null,
      isPicker: this.round === 3 && this.phase !== 'FINAL_ROLL' && id === this.pickerId,
      hasAssignment: this.assignmentsFor(id).length > 0,
    };

    if (this.isWriting()) {
      const mine = this.assignmentsFor(id).filter((a) => !a.matchup.removed);
      const index = mine.findIndex((a) => !a.caption.text);
      if (index !== -1) {
        const { matchup, caption } = mine[index];
        view.prompt = {
          matchupId: matchup.id, photo: matchup.photo, draft: caption.draft,
          number: index + 1, total: mine.length,
        };
      }
    }

    if (this.phase === 'FINAL_ROLL') view.picker = null; // phones wait for the dice

    if (view.photoVote) {
      const box = this.photoBox();
      const ballot = box.ballots.get(id);
      view.photoVote.mine = box.entries.filter((e) => e.playerId === id).map((e) => e.id);
      view.photoVote.votes = ballot?.votes ?? {};
      view.photoVote.sent = ballot?.sent ?? false;
    }

    if (view.final) {
      const final = this.matchups[0];
      const ballot = final.ballots.get(id);
      view.final.mine = final.captions.find((c) => c.playerId === id)?.id ?? null;
      view.final.votes = ballot?.votes ?? {};
      view.final.sent = ballot?.sent ?? false;
    }

    if (view.matchup) {
      const m = this.matchups[this.current];
      const mineIndex = m.captions.findIndex((c) => c.playerId === id);
      view.matchup.mine = mineIndex === -1 ? null : 'AB'[mineIndex];
      view.matchup.myVote = m.votes.get(id) ?? null;
      view.matchup.canVote = this.phase === 'VOTING' && mineIndex === -1 && !m.votes.has(id);
    }
    return view;
  }

  destroy() {
    clearTimeout(this.timer);
  }
}

function cleanCaption(text) {
  return String(text ?? '').replace(/\s+/g, ' ').slice(0, MAX_CAPTION);
}
