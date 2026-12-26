# Testing

The commands are in the [`README`](../README.md#tests).

## Both looks

Players choose between today's look and the new one, so every browser test runs in both:
`npm run test:e2e` and `npm run test:e2e:new`. Run the files a change touches in both looks before the
first push. GitHub runs all of them on each pull request, on 16 machines (8 parts for each look).

A new push to a pull request cancels the run of the previous one. GitHub shows those runs as cancelled:
they aren't failures.

## Traps

- The emulators need Java.
- The tests of one folder share the emulators and a fake API, so they run one at a time. Two runs at once
  need two copies of the repository with different ports.
- The first test can time out while Vite prepares the app for the first time. Run it again before looking
  for a bug.
- Today's playful buttons contain their text twice. Find them with `playfulButton(page, "Create game")`
  from `tests/e2e/helpers.ts`, not by their exact name.
- Playwright's `"**/login"` doesn't match `/login?next=…`. Compare `url.pathname` instead.
- Chromium only pretends to be an iPhone. What depends on Safari has to be checked on a real one.
