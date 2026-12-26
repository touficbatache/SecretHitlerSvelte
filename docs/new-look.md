# The new look

A beta that each player turns on in the home page's menu, with "New design (beta)". The choice is kept in
the browser (`design` in its local storage), so it is per device. `usesNewLook()` in
[`src/lib/new_look.ts`](../src/lib/new_look.ts) reads it. Everybody else has today's look: turning the new
one on for everyone is the owner's decision.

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
| In Safari                   | 390x661          |

Heights use `dvh`, and what is at the edges respects `env(safe-area-inset-…)`. The smallest phone the
tests check is 320 px wide.

## Windows

Every window over a page, in both looks, is made with
[`Overlay.svelte`](../src/lib/components/Overlay.svelte): mostly through `Over` (new look), `MoveWindow` (new
look, during a game) or `FloatingWindow` (today's look). It gives them all the movement of the home page's menu:
200 ms to open, and the same to close. A unit test fails when a window is made without it.

- What closes is a copy of the window, which takes its place and only plays the movement (`playClosing` in
  [`overlay_transitions.ts`](../src/lib/overlay_transitions.ts)). The window itself goes at once, so what it
  shows can't change while it closes, and a click can't reach it.
- Don't use Svelte's `out:` or `transition:` for a window. By default they are only played when the block right
  around the element goes, and ours often go with something larger: an `{#await import(…)}` or a phase of the
  game. With `|global` they are always played, but Svelte then keeps the whole page until they end. When something
  else changes meanwhile, Svelte 4 can lose track of that page, and it stays on the screen for good, over the
  next one: "Play again" and the sign-in window did that when this was tried.
- Nothing moves when the page changes, except between the home page and the sign-in window, which share a layout
  (see [`page_groups.ts`](../src/lib/page_groups.ts)), nor for people who asked their device to reduce motion.

## Installing the app

Chrome tells the page when it can install the app, and the page then shows a button. iPhones and iPads
have nothing of the kind: only the player can do it, with Share, then "Add to Home Screen". See
[`src/lib/install.ts`](../src/lib/install.ts).
