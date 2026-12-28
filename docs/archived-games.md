# Archived games

The server puts a game away as soon as it ends, or 48 hours after its last move, and frees its code. The
server's side is in `docs/archive.md` of
[SecretHitlerFirebase](https://github.com/touficbatache/SecretHitlerFirebase).

## The players stay on the same page

- `gameDataStore` listens to `playerViews/<code>/<uid>`. When that is gone, it goes on with
  `archivedViews/<key>/<uid>`, and keeps showing the last view until the archived one is there. Nobody
  sees the change: the end screen, the board and "Play again" stay where they were.
- The key is `<createdAt>-<code>`, because a code alone may be another game's by now. It comes with every
  view, and the browser remembers it next to the code: that is how a reload, or a phone that was asleep,
  finds the end of the game.
- An archived game has no presence: nobody shows as offline.
- The archived view is only `null` if the player isn't in that game: they go home.
- "Play again" shows for an hour after `endedAt`. It sends the key as `id`, since the code no longer
  leads to the game.

## Those who watch

They write their own id in `watchers/<code>`, which nobody can read, and the server gives them the public
view once the game is archived. If the game turns private first, they get nothing.

## Old games

- `/history/<id>` shows one. The id is the key written in base 36, so that a streamer's address bar
  doesn't show the code. It isn't a secret: the database rules decide who can read the game.
- It isn't one of the game pages (`routing.ts`): it leaves the player's current game alone.
- A game that was never finished opens there too, and so does one that was archived while its page was
  open. Each player still only sees what they knew.

## Closed lobbies

The server closes a lobby an hour after somebody last joined or left. Its players find
`{ status: "deleted", reason: "inactive" }` in place of an archived view, and the waiting room says so. A
lobby that its owner left has no such note: its players go home, as before.

## A trap: leaving a game's page

On a game page, a player without a current game is sent home (`+layout.svelte`). To forget the game and
open another page, use `leaveGameFor(path)`: it does both at once. The layout also waits until the page
and its data agree, because the data changes first.
