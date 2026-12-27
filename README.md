# Caption the Archive

A party game for one shared screen and up to 20 phones. Three rounds of captioning each other's photos, plus a vote for the best photo.

1. **Round 1:** everyone uploads a photo, two people caption each one, and the room votes.
2. **Round 2:** same again with new photos.
3. **Favorite photo:** everyone gets 5 votes to spread across all the photos sent so far. Whoever sent the winner picks the final photo.
4. **Final round:** that player chooses one photo, everyone captions it, and each player has 5 votes to spread out or stack.

React + Tailwind on the front, Node + Express + Socket.io on the back. Needs Node 22 or newer.

## Play on your Wi-Fi

```
npm install
npm run build
npm start
```

Open http://localhost:3001 on the laptop plugged into the TV and click **Host a game**. Phones must be on the same Wi-Fi. The QR code uses your laptop's Wi-Fi address automatically. If phones can't connect, allow Node through your firewall. Some school and guest networks block devices from reaching each other, so use a hotspot or put the game online instead.

## Work on the code

```
npm run dev     # http://localhost:5173, reloads as you edit
npm test        # game rules + a 20-player, 3-round socket game
```

## Put it online

The game needs a server that stays running, so it can't go on GitHub Pages, Vercel or Netlify. Render's free plan works, and this folder includes a `render.yaml` that sets everything up.

1. Put this folder in a GitHub repo. Don't include `node_modules` or `dist`; `.gitignore` already skips them.
2. Sign in at [render.com](https://render.com) with GitHub.
3. Click **New**, then **Blueprint**, pick the repo, and click **Apply**.
4. Wait for the first build (a few minutes). Your game is at the `onrender.com` link Render shows.

Things to know about the free plan:

- After 15 minutes with nobody connected, the server goes to sleep. The first visit after that takes about a minute to load. Open the link yourself a few minutes before the party.
- Games and photos live in the server's memory, so a sleep, restart or new deploy ends any game in progress and deletes its photos.
- Run exactly **one** instance. Games live in that process's memory.

Any other host that runs a long-lived Node process works too (Railway, Fly.io). Use the build and start commands from `render.yaml`.

## How it fits together

| File | What it does |
| --- | --- |
| `server/game.js` | The state machine, timers, scoring, and what each screen may see |
| `server/matchmaking.js` | Gives each photo two writers, never its owner |
| `server/app.js` | Rooms, joining, photo uploads, sockets |
| `src/useGame.js` | Client connection, reconnects, mirrors server state |
| `src/compressImage.js` | Shrinks photos before upload |
| `src/index.css` | Colors, type, the cut-paper shapes, and all motion |
| `src/components/Character.jsx` | The 20 characters and their moods |
| `src/components/Backdrop.jsx` | The hills, clouds and bubbles behind every screen |
| `src/components/SpreadVote.jsx` | The 5-vote screen on phones, for photos and final captions |
| `src/components/DiceRoll.jsx` | The dice roll that breaks a tie for best photo |
| `src/components/Logo.jsx` | The hand-warped logo |
| `src/pages/` | Landing, Host (TV), Play (phone) |

Clients never change game state. They send an action, the server checks it, then sends every screen its own view.

## Rules the code settles

- **One caption missing:** no vote. The opponent gets 100 points for every two eligible voters, rounded up.
- **Both missing:** the photo is skipped.
- **Time runs out mid-sentence:** whatever was typed is used.
- **Phases end early** when everyone has finished writing, or every connected voter has voted.
- **Unanimous bonus:** every vote cast went to one caption, even if some people didn't vote.
- **Leaderboard:** every 5 matchups (or once at halfway if there are fewer than 10), and at the end of rounds 1 and 2.
- **Round 2 photos:** the round starts when everyone has sent one, or after 3 minutes. If fewer than 4 arrive, round 1 photos fill the gap.
- **Favorite photo vote:** every photo from rounds 1 and 2, once each. 5 votes each, never on your own photo, 100 points per vote to whoever sent it. Votes placed but not sent still count when time runs out.
- **Final photo picker:** whoever sent the photo with the most votes. A tie goes to a dice roll on the TV between the tied players, skipping anyone who has left. If the picker is kicked, the dice roll again. The picker gets 3 minutes, then an earlier photo is used.
- **Final votes:** 100 points each, never for your own caption. Votes placed but not sent still count when time runs out.
- **Photo credit:** who sent a photo stays secret until the votes are in, then it's shown with the results and in the end-of-game gallery.
- **Kicked mid-game:** their photo and captions are removed from the matchups still to come.

Every player is assigned one of 20 characters when they join. On the TV they sleep until their photo arrives.

Timers are in `DURATIONS` at the top of `server/game.js`.

## Limits

- Restarting the server ends every game in progress.
- Photos are kept in memory only, and are deleted 30 minutes after everyone leaves the room.
- Nobody can join after the game starts. Players who already joined can always come back on the same browser.
