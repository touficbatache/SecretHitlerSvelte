# The old look

At the end of 2026, everybody got the new design. The code of the one before was kept, and nothing in the app
leads to it. It is marked, so that it can be found and taken out.

## The marks

Search for `OLD LOOK`:

- On the first line of a file: only the old look uses the whole file.
- `<!-- OLD LOOK -->` and `<!-- END OF OLD LOOK -->` in a shared file: only the old look uses what is between them.

What is marked is only what the page shows. In the scripts of the shared files, a few values and functions
also serve the old look alone: the lint finds them once the marked parts are gone (see below).

## Seeing it

In the browser's console, `localStorage.design = "old"`, then open the page again. `delete localStorage.design`
goes back. `npm run test:e2e:old` runs the browser tests in it, and `DESIGN=old npm run test:full` the full games.
GitHub doesn't run them.

## Taking it out

1. Delete the marked files, and what is between the two marks in the others.
2. In [`new_look.ts`](../src/lib/new_look.ts), `usesNewLook()` is now always true: remove it and everything that
   asks it, `isNewLook` in the components included. `Bare.svelte` goes away with it.
3. Run `npm run lint`: it lists what nothing uses any more, starting with the imports of the deleted files. Then
   `npm run check`.
4. In the tests, remove `isNewLook` with what is only for the old look, and `DESIGN` in the two Playwright
   configurations. In `package.json`, remove `test:e2e:old`.
5. In [`app.html`](../src/app.html), remove `design` from the script that covers the page.
6. Delete the pictures below, then the libraries that nothing imports any more: `three`, `@threlte/…` and
   `@iconify/svelte`, with their types.
7. Look at every screen of `/design/all`, on a phone and on a computer. Some styles in
   [`app.postcss`](../src/app.postcss) and `tailwind.config.js` may still serve both: remove them one by one.

## Its pictures

A picture can't hold a mark. In `static/`, only the old look uses these:

- `background.png`, `bottombar.png`, `election_tracker.png`, `hand_drawn_x.svg`, `paperback.png` and
  `title_hitler.png`
- everything that starts with `board_`, `btn_`, `card_`, `highcontrast_`, `illustration_`, `pile_`, `placard_`,
  `player`, `policy_` or `skw_logo`
- `logo.png`, `logo_nsk.png` and `logo_nsk_s.png`, but not `logo.svg`
- the font `museo.otf`

`apple-touch-icon.png` stays: nothing in the code names it, but iPhones ask for it.

In the new design, `src/lib/design/art/icons/design.svg` (a paintbrush) isn't used any more either: it was next to
the switch of the beta.
