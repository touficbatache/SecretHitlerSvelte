# The new look

The design of the whole app. It was a beta that players turned on in the menu, until the end of 2026. The
look before it is still in the code, and nobody sees it any more: see [`old-look.md`](old-look.md).

## Seeing the screens

`/design/all` lists the screens with made-up players, without an account or a game. These pages always
have the new look.

## Two layouts

`isDesktop` in [`src/lib/design/desktop.ts`](../src/lib/design/desktop.ts) decides: a window at least
900 px wide and 560 px high, wider than it is high, gets the layout for computers. Everything else gets
the phone's, including a tablet held upright and a phone held sideways.

## Sizes to check on an iPhone

Safari's bar takes a good part of the height, so the same phone has two sizes. For a 390x844 iPhone:

| Where                       | Size of the page |
| --------------------------- | ---------------- |
| Opened from the Home Screen | 390x797          |
| In Safari                   | 390x645          |

Heights use `dvh`, and what is at the edges respects `env(safe-area-inset-…)`. The smallest phone the
tests check is 320 px wide.

The Safari size was measured on a real iPhone. The other sizes to check: 375x553, 320x568, 430x885 and 412x915.

A screen adapts with one unit that grows with the room it has (`--g`, `--k`, `--logo`, `--q`), and every size
in it is a multiple of that unit. Fixed steps ("under 600 px, use this size") leave heights between two steps
where something overlaps or scrolls.

## The game on a phone

Outside a vote, the status, the boards, the tracker and the team counts are one block in the middle of what the
players and the bottom strip leave, with equal gaps of 20 px at most. On a shorter phone, the gaps shrink first
(down to 8 px), then the seals of two rows of players and the space between these rows, then the boards. All of it
is worked out in the styles of [`Table.svelte`](../src/lib/design/screens/Table.svelte), from the height of the
window: what is in the block has to be counted there (`--left`, `--pieces`, `--gaps`), or it isn't in the middle.

## Reactions

A player's reaction is written straight in the database, and its rules check it (see "Reactions" in the
[API's README](https://github.com/touficbatache/SecretHitlerFirebase#readme)). Only the last one of each player is
kept, and it goes away with the game. The server says in `canReact` who may send what, so an older server shows
no button at all.

- A reaction takes the place of the player's coin when the players are on the screen. When the bar
  hides the players, it goes between the two boards: left, right, middle, and a fourth one takes the place of the oldest.
- It lasts 2.3 seconds, in `REACTION_MS` and in the styles of [`Reaction.svelte`](../src/lib/design/Reaction.svelte),
  [`Seat.svelte`](../src/lib/design/Seat.svelte) and [`ReactButton.svelte`](../src/lib/design/ReactButton.svelte).
  The rules allow one every 2 seconds: a little less, so that a slow connection never refuses one.
- The screen can change while a reaction shows, and it goes on in its new place. That is what `--since` is for: the
  movement starts as far in as it already was.
- Whoever comes back doesn't see the old ones, and without a connection the button is off: the database would keep
  the reaction and send it once its moment has passed.
- `/design/table?react` shows them without a server, `?react=all` shows everybody at once, and `?react=ann:liar` only
  one player's.

## The small screens

- [`Waiting.svelte`](../src/lib/design/screens/Waiting.svelte) is a turning wheel with a sentence under it, or without
  one: finding the next game, coming back to one, creating one, signing out.
- [`Notice.svelte`](../src/lib/design/screens/Notice.svelte) is a drawing, a title, a sentence and one or two
  buttons. It is for a page that has nothing else to show: a link to another game, a game that can't be joined, or
  one that isn't there.

`/design/notice` and `/design/waiting` show them. Their cases are listed in `/design/all`.

## Windows

Every window over a page, in both looks, is made with
[`Overlay.svelte`](../src/lib/components/Overlay.svelte): mostly through `Over` (new look) or
`FloatingWindow` (the old look). It gives them all the movement of the home page's menu:
200 ms to open, and the same to close. A unit test fails when a window is made without it. The home
page's own menus are made with it too: "Menu" on a phone, "My account" on a computer.

- What closes is a copy of the window, which takes its place and only plays the movement (`playClosing` in
  [`overlay_transitions.ts`](../src/lib/overlay_transitions.ts)). The window itself goes at once, so what it
  shows can't change while it closes, and a click can't reach it.
- The time of a movement only starts once the window's first frame is on the screen (`move`, same file). Safari
  draws the whole page behind again in that frame. The new look's pages are heavy to draw, so an iPhone took
  longer than the 200 ms and only showed the end: no movement at all. Chrome doesn't do that, so neither a
  computer nor the tests show it. Don't use Svelte's `in:`, whose time starts at once. The Web Animations standard
  asks browsers to wait for that frame, but Safari doesn't: waiting for `ready`, or for one frame, isn't enough.
  The phone's home page also has a layer of its own (`will-change`), which about halves the wait, except when
  a window opens from the menu. Only add others after measuring: each one takes memory.
- Don't use Svelte's `out:` or `transition:` for a window. By default they are only played when the block right
  around the element goes, and ours often go with something larger: an `{#await import(…)}` or a phase of the
  game. With `|global` they are always played, but Svelte then keeps the whole page until they end. When something
  else changes meanwhile, Svelte 4 can lose track of that page, and it stays on the screen for good, over the
  next one: "Play again" and the sign-in window did that when this was tried.
- No window moves when the page changes (the whole page fades, see below), except between the home page and the windows with an address of their own,
  the sign-in, My profile and Account settings, which share its layout (see
  [`page_groups.ts`](../src/lib/page_groups.ts)). On a phone, the last two are pages and change like the
  others. Nothing moves for people who asked their device to reduce motion.

- When the keyboard of a phone opens, the window glides to the middle of what is left of the screen, and back
  ([`above_keyboard.ts`](../src/lib/design/above_keyboard.ts), for every window made with `Over`). The keyboard is over the
  page, whose height doesn't change: neither `dvh` nor `position: fixed` know about it, only `visualViewport`.

## The player's wins, My profile and Account settings

- The wins are counted in the browser, from the player's list of games: each finished one has the team they were in
  ([`wins.ts`](../src/lib/wins.ts)). Hitler counts as fascist, and an executed player wins with their team. There is
  no counter to keep right on the server, and merged accounts add up by themselves.
- The numbers shimmer while they load. When they can't be loaded, or when a game doesn't say its team, they stay
  empty: a wrong total would be worse than none.
- [`wins_art.ts`](../src/lib/design/wins_art.ts) draws the box, the banners and the papers of the nickname and of
  the games played for the width that they have, so that the teeth and dots always come out whole.
- The box falls from above the screen each time the home page appears (`falls` in
  [`WinsBox.svelte`](../src/lib/design/WinsBox.svelte)), faster and faster. From the very edge of the screen, it was so
  slow at first that it seemed to glide; and stopping dead was too brutal, so it sinks 5 px when it lands. The gold
  ribbon and the medal are drawings of their own, so that both can swing.
- My profile (`/profile`) has the nickname, the wins, the way to the game history and the statistics. Account settings (`/account`) has
  the email, the phone number and the Google account. Both are pages on a phone, and windows on a computer
  ([`AccountFrame.svelte`](../src/lib/design/AccountFrame.svelte)). The old look has neither name: its My account is
  `/account`, and `/profile` goes there. A sentence that sends the player there uses `accountPageName` in
  [`new_look.ts`](../src/lib/new_look.ts).
- The statistics, the leaderboard and the other players' records come from the server, which counts them
  ([`player_stats.ts`](../src/lib/player_stats.ts); what is counted is in the server's `docs/stats.md`). The rankings
  and the favourites are worked out from them in [`stats.ts`](../src/lib/stats.ts): with fewer than 5 games, a win rate
  says more about luck than about the player, so nobody is ranked, a best teammate
  or a toughest opponent before.
- The leaderboard and a player's profile are steps in the browser's history without an address of their own
  (`pushState`, `stats` in [`app.d.ts`](../src/app.d.ts)). Closing them goes back to My profile first, in one go, and
  then home, so that the back button doesn't open them again.
- Before the first finished game, My profile only leads to a new one. The way to the game history stays when the player
  has a game that isn't finished.
- The other steps of Account settings are windows, on a phone too.
  [`MyAccount.svelte`](../src/lib/components/MyAccount.svelte) has what it does, for both looks, and
  [`AccountSteps.svelte`](../src/lib/design/screens/AccountSteps.svelte) how the new look shows it.
- `/design/home` and `/design/profile` take `?name=` and `?wins=7,5`, `loading` or `none`. `/design/profile` also takes
  `?stats=few`, `none`, `loading` or `failed`, `?view=leaderboard`, and `?player=Emma` with `&loading`, and `/design/account` takes
  `?streamer`.
- In streamer mode, dots take the place of the player's emails and phone number, in both looks, and holding them shows
  what they hide ([`PrivateText.svelte`](../src/lib/components/PrivateText.svelte)). Any new sentence with one of them
  has to use it, or `HIDDEN_TEXT` where only a text fits. Not hidden: an email or a number that the player types (the code in Join game is), and the sign-in page, which
  can't know, since the setting is in the account.
- The name tag at the top of the home page goes on 100px above its place, and the nickname goes up a little when the
  page goes under a status bar. The installed app stays below it (see "Opening the app"), so today only the
  pictures of [`docs/pictures`](pictures) show that.
- The logo also exists without its slant, for a later change: `isStraight` in
  [`Logo.svelte`](../src/lib/design/Logo.svelte). Nothing uses it yet.

## The background

The quilt stays where it is while a page scrolls over it. For that, `.quilt` goes on the element that scrolls, not on
what is inside it: `Screen`, `FullPage` and `AccountScreen` do it, so a new page only has to use one of them. Don't use
`background-attachment: fixed`, which iPhones don't follow.

## Join game

- The codes of the public games always show, in streamer mode too: only the code that the player types is hidden.
  The old look hides those of the games to join, since December 2024: somebody could make their game public by
  mistake, make it private again, and find in it a player who had kept the code. That is unlikely, and the owner can
  always create another game.
- The page shows the first games of each list: 2, or 3 where the code and the two lists are side by side (1260 px wide
  or more). "See more" opens the whole list, which is a step in the browser's history without an address of its own
  (`pushState`, `publicGames` in [`app.d.ts`](../src/app.d.ts)), so the phone's back gesture closes it. Refresh with
  `refreshAll`: `invalidateAll` would close it too.
- `/design/join` takes `?games=none`, `no-join`, `no-watch`, `loading` or `failed`, and `?streamer`.

## Opening the app

- The app downloads everything on one screen when it opens, so that nothing comes bit by bit afterwards.
  [`hooks.client.ts`](../src/hooks.client.ts) covers the page before it exists,
  [`load_all.ts`](../src/lib/design/load_all.ts) downloads, and
  [`open_app.ts`](../src/lib/design/open_app.ts) shows
  [`Loading.svelte`](../src/lib/design/screens/Loading.svelte) if it takes long enough to be seen, and has all the durations.
- The lists of pages, screens and pictures build themselves: a new file needs nothing here. A font does (`FONTS`).
- `app.html` draws what needs no download: the two halves, the seam, the strip and the empty bar. The cards and the sentences come
  as soon as they are there, in `Loading.svelte`, which has the same pieces and goes on from the same moment. The styles
  of these pieces are only in `app.html`. Their names must not be ones that `.new-look` styles already use, or
  the picture jumps when `Loading.svelte` takes over.
- A first visit shows it at once. The next ones usually open before it starts (`--after`): most of the app is on the device.
  The development server doesn't let the browser keep its files, so there it shows each time.
- Nobody waits for it: once the page is ready, it only finishes to come in (about a second) and fills its bar.
- On a phone, the logo is where the home page has it: the sizes follow those of `Home.svelte`. At the end, the screen opens in
  the middle and the logo goes to its place on the page, wherever that is. On a page without a logo, it fades.
- The bar shows what is really downloaded. After 5 seconds, the page only waits for what it
  shows itself, and the rest goes on behind it.
- On the way to a game, the screen goes as soon as the game is there.
- CSS animations are paused under the cover ([`app.html`](../src/app.html)), or they would be over before anybody sees
  them. A movement started by code has to wait for `whenOpened` in [`opening.ts`](../src/lib/opening.ts), as the box with
  the wins does.
- Its sentences are those of How to play, word for word: `tips.test.ts` checks it.
- Firebase tells browsers to keep the files of `_app/immutable` and the fonts for a year (`firebase.json`). The first ones get
  another name when they change; a font that changes needs a new name too. A file of an older version isn't there any more: it must
  answer 404, not the app's page, which the browser would keep in its place for a year.
- To see it: `/design/loading`, or `?at=0.5` to stop there.
- The browser tests start as on a second visit (`loaded` in the browser), where the loading screen only shows if the page takes a while.

## From one page to another

- The page fades out as soon as the player asks for another one, whatever the connection: waiting on the same screen after a
  tap was worse than an empty one. The screen is black for a moment, then the next page fades in, whole. All of it is in
  [`page_transition.ts`](../src/lib/page_transition.ts), called by the main layout for every page.
- Each fade only starts once its first frame is on the screen (`start`), as for the windows above: Safari can take as long as
  the fade to draw the whole page, and went from one page to the other in two or three jumps.
- The next page waits at 1% and not at 0: Safari doesn't draw what can't be seen, so at 0 the slow frame comes once the fade has
  started, whatever the wait. On black, nobody sees the difference.
- The Motion library was tried (version 15): it starts its fades like `animate` does, with the same jumps.
- "Whole" is with its game, its pictures and nothing marked `data-loading`. After half a second the page shows anyway, and what comes
  later fades in by itself in the place of what was marked (`fadeInWhatComesLate`). Put `data-loading` on what holds the place of
  something that is loading: nothing else is needed.
- On a phone, My profile and Account settings are pages, although the home page stays behind them
  (`WINDOWS_ON_COMPUTERS` in [`page_groups.ts`](../src/lib/page_groups.ts)). The leaderboard and a player's profile open
  without a navigation, so My profile asks for the change itself, with `changePage`.
- A page that only leads to another one, such as `/reconnect`, isn't seen. If the next page itself takes long, a wheel shows.
- The old page has to stay as it was until it is gone: the lobby keeps its last players when the game starts, and
  `leaveGame` forgets the game and goes home in one go.
- Don't give a page a fade of its own when it opens: there would be two, one after the other.
- CSS animations of the next page are paused until it shows. The home page and the windows over it keep their own movement: signed out, Create
  game and Join game go straight to the sign-in window, since a page in between would make the home page blink.
- Nothing fades for people who reduce motion, nor after a swipe back on an iPhone, where Safari has moved the pages.
- The browser's View Transitions were tried first: they keep the old page on the screen until the next one is ready.

## A page that couldn't load

[`LoadFailed.svelte`](../src/lib/components/LoadFailed.svelte) takes the place of any page of the new look whose files
couldn't be downloaded (`/design/loadFailed`). It must not need any of them: flat colours, one drawing in its own
code, and the two fonts, with others to fall back on.

## The bar under the boards

During a game, what somebody has to do is in a bar at the bottom of a phone, and in the panel on the right of a
computer, so the boards stay in sight: a player to pick
([`PickBar.svelte`](../src/lib/design/PickBar.svelte)), and the policies in somebody's hand or the next three that
the President looks at ([`CardBar.svelte`](../src/lib/design/CardBar.svelte)), and the government to elect with everybody's
ballots ([`ElectionBar.svelte`](../src/lib/design/ElectionBar.svelte)). Two things still cover the game: the membership card that the President sees
([`Membership.svelte`](../src/lib/design/screens/Membership.svelte)), and what an executed player is told, once
([`Executed.svelte`](../src/lib/design/screens/Executed.svelte)). Nothing can be minimized: the old look still can.

- The election's bar has the same height from the first vote to the result. The table shows it by itself, so the game
  and the page to watch one have the same. The President and the Chancellor are always both on its first line: when you are
  one of them, you are there and at the bottom, with your ballots.
- After a vote that fails, the server has already counted it in `electionTracker`: at 1, two more fails are left.
- The bar keeps its height when a card is tapped. The boards take the height that is left, so a text that gets one
  line longer would move them under the player's finger.
- The two piles show on a phone only while a government holds policies, or while the President looks at the next three.
- What the bar says is in [`move_words.ts`](../src/lib/design/move_words.ts). Its texts are the new look's own:
  the old look keeps its question and its "Are you sure?".
- The Chancellor taps the policy to **enact**. The server is still told which one is **discarded**, the other one.
- For the other players, the bar shows who has to play. When that player is away for more than 5 seconds,
  "Reconnecting…" takes the place of the text. The hidden text keeps its room, so the boards don't move. Without a
  bar, it is in place of the title over the boards. To see it with made-up players:
  `/design/gameplay?phase=election_presidentChoosingChancellor&offline=phishman`.

## The cards that move

[`moves.ts`](../src/lib/design/moves.ts) moves them, and [`card_moves.ts`](../src/lib/design/card_moves.ts) says which ones
go from one state of the game to the next.

- The server doesn't wait for a card to land. In the new look, the page shows each state of the game only once
  the cards that lead to it are there ([`in_step.ts`](../src/lib/in_step.ts)): about half a second per card. None is skipped.
- A discard is secret. The other players see one of the backs leave, chosen at random by their own browser, and the
  copy that flies has no face at all. Never send, or guess, the real one.
- A player who sees the faces but didn't make the move, as with the game open in two tabs, sees no card leave when
  the page can't know which one it was.
- The player who discards sees their card leave before the server answers. It stays on the pile until the next state is
  on the screen. If the server refuses, it is back in the hand.
- The enacted card turns over on its way to the board, and doesn't drop there a second time. After three failed
  governments, the top policy comes from the pile, turns over in front of everybody, then goes to its board.
- Nothing flies with "Reduce motion" on, nor in a tab that isn't in front: the game must never wait for a movement that
  the browser doesn't play.

## From one step of the game to the next

[`easing.ts`](../src/lib/design/easing.ts) has the speeds that all movements share. The browser does the moving
(`element.animate` and the styles): the library Motion was considered, and nothing here needed it.

- [`glide.ts`](../src/lib/design/glide.ts) takes the table to the next step in 200 ms. Whatever has `data-glide` and is
  on both steps goes to its new place, and what is new in the panels comes in. A new piece of the table only needs
  `data-glide`. The page itself changes at once: nothing waits for it, neither a tap nor a test.
- One important movement at a time. The pause after a failed government is for reading the result: the token of
  the tracker waits. Then `failGovernment` in [`Table.svelte`](../src/lib/design/screens/Table.svelte) dims the rest,
  moves the token (and, after the third failure, the top policy), and the next step shows, about 1.2 seconds later.
  So during that pause, the tracker shows one failure less than the game has. Spectators and old games don't wait.
- The coin on the tracker says that a government has failed. It is red when one more fail is enough.
- `/design/gameplay?failing` plays three failures in a row, and `?moves` a government that enacts a policy.

## The intro

The server gives 37 seconds, or 8 without the explanations. [`intro.ts`](../src/lib/intro.ts) shares what the server gives between
the pages, up to the last 3 seconds, so another length needs no change here and a reload comes back to the same page.
The old look has its own pages in the same time. To see it: `/design/intro?role=fascist`, `hitler`, or `hitler-alone` for
a Hitler who doesn't know the fascists, with `&page=1` to `5` or `count` to stop there, and `&short`.

## The stamped frames

[`scripts/frames.mjs`](../scripts/frames.mjs) draws every frame in `src/lib/design/art/frames` (not the
coins, the strips and the words). To change one, change the script and run `node scripts/frames.mjs`.

- A frame is one SVG without a size of its own: it takes the size of its piece (`100vw` by `100vh` inside
  it), and works out how many teeth and dots fit. The CSS only puts it there, in one piece.
- Don't cut a frame into corners and sides with `border-image`, and don't repeat a part of it. When a part
  doesn't end on a whole pixel of the screen, what is behind shows through as a line. It can't be seen at 1,
  2 or 3 pixels per px, but at 80% zoom on a Retina screen, and on some Android phones, it can.
- The light is in the SVG too, inside the first line. A light laid over the frame with CSS is a rectangle: it
  can't follow the teeth, so its outline shows, and it washes out the dots and the lines.
- The dialogs and the small black buttons have a quarter circle in each corner, and a line that bends around it
  (`rounds`). The bends cover the square corners of a line drawn all round, so nothing has to meet exactly.
- The grain is `--grain`, drawn by [`scripts/grain.mjs`](../scripts/grain.mjs), for the boards and the cards too.
  It has as much light as dark, so the paper keeps its colour: one that only darkens makes everything dim.
- A frame at another size (a small button, the home page on a computer) is the class `resized` and `--zoom`.
- Don't cut a picture out with `<mask>`: Safari draws masks at a low resolution, so the "nein" of the ballots was
  blurred on iPhones, and sharp in Chrome. Draw the holes over it instead, in the colour of the paper.
- In Safari, an `<svg>` inside something drawn with `<use>` lands in the wrong place.
- Browsers without `round()` or `atan2()` in CSS don't adjust the teeth: the last one is cut by the corner.

## Installing the app

Chrome tells the page when it can install the app, and the page then shows a button. iPhones and iPads
have nothing of the kind: only the player can do it, with Share, then "Add to Home Screen". See
[`src/lib/install.ts`](../src/lib/install.ts).

## Zoom and long presses

In both looks, the page can't be zoomed with two fingers or a trackpad, and a long press or a right click on a picture
doesn't offer to save it, as in an app from a store. It takes several things, because no browser follows all of them:
`touch-action` and `-webkit-touch-callout` in [`app.postcss`](../src/app.postcss), the `viewport` in
[`app.html`](../src/app.html), and the events in [`like_an_app.ts`](../src/lib/like_an_app.ts). The browser's own
zoom, with the keyboard or its menu, still works for who needs larger text. Whoever really wants a picture can still
get it: this isn't a protection.

## The first moment of the installed app

While an app opens from the Home Screen, an iPhone shows a picture that the page links with
`apple-touch-startup-image`. Without one of exactly the size of its screen, it shows white: it doesn't read
`background_color` in the manifest, which is for Android.

So [`src/app.html`](../src/app.html) links a plain picture, in the colour of the page, for each size of iPhone
(`static/launch`, named by its size in pixels). A new size of iPhone needs its own picture and its own line; a unit test
checks that they match. iPads have none and still open on white.

## The top of the installed app

Since iOS 26, an iPhone blurs the top of an app opened from the Home Screen, down to about 105 px, so the
first row of the game table was blurred. Moving the page down doesn't remove the blur, and `theme-color` and the
page's background have no effect on it. Safari looks at the middle of the screen, 4 px from the top, for an
element that is `fixed` or `sticky`, solid and at least 90% wide. When it finds one, it paints the area
behind the clock in that element's colour and doesn't blur anything.

`#ios-top-bar` in [`src/app.html`](../src/app.html) is that element. It is in both looks, and can't be seen:

- Above 10 px high, Safari reads the colour from the CSS without looking at what is drawn. With
  `background-clip: text` and no text, nothing is drawn. So it has to stay 11 px high or more.
- It must be in the page from the start, above everything else, and without `backdrop-filter`.
- `apple-mobile-web-app-status-bar-style` must not be `black-translucent`: the blur then always stays. An
  app keeps the value it had when it was added to the Home Screen.
- A window opened with `showModal()` is above it, whatever its `z-index`.

It works on a real iPhone, with our `black` status bar (December 2026). None of this is documented by Apple, so it
can change, and only a real iPhone shows it:
[the rules, read in Safari's source](https://github.com/rexdotsh/ios-pwa-top-blur).
