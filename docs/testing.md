# Testing

The commands are in the [`README`](../README.md#tests).

## On each pull request

Run the files a change touches before the first push. GitHub runs all of them on each pull request, on 8
machines. Nothing tests the old look any more, except `npm run test:e2e:old` on a computer: see
[`old-look.md`](old-look.md).

A new push to a pull request cancels the run of the previous one. GitHub shows those runs as cancelled:
they aren't failures.

## What GitHub runs

A script, [`what-to-run.sh`](../.github/scripts/what-to-run.sh), decides at the start of each workflow. The
API's repository has the same one: change both together.

| What happens                                                         | Tests             | Deploy |
| -------------------------------------------------------------------- | ----------------- | ------ |
| A pull request                                                       | All               | No     |
| A pull request that only changes documentation                       | Formatting, build | No     |
| A merge, with exactly the code that the pull request was tested with | None              | Yes    |
| Any other merge                                                      | All               | Yes    |
| A merge that only changes documentation                              | None              | No     |

- "Exactly the code" means that all the checks of the pull request passed, the full games included, that it had
  everything `master` had, and that no file differs. So rebase a pull request on `master` before merging it:
  otherwise everything runs again.
- The full games also run again after a merge when the other repository has changed since the pull request.
- When the script can't tell, everything runs.
- Documentation is `docs/`, `.claude/` and the `.md` files at the root.
- The full games are played on 3 machines, one for each long game. The last one plays whatever the others don't,
  so a new test always runs somewhere.

## Traps

- Don't give a check less time to pass than the usual 5 seconds, and don't wait for a fixed time before looking:
  GitHub's machines are sometimes slow, and the test then fails by chance. Use `expect.poll`, or measure the time
  in the page itself.

- The loading screen can be in front of the page just after `goto` or `reload`. Playwright waits for it
  before a click, but not before the mouse's wheel, the keyboard or a screenshot: wait for `html.opening` to be gone.
- The emulators need Java.
- The tests of one folder share the emulators and a fake API, so they run one at a time. Two runs at once
  need two copies of the repository with different ports.
- The first test can time out while Vite prepares the app for the first time. Run it again before looking
  for a bug.
- The old playful buttons contain their text twice. Find them with `playfulButton(page, "Create game")`
  from `tests/e2e/helpers.ts`, not by their exact name.
- Playwright's `"**/login"` doesn't match `/login?next=…`. Compare `url.pathname` instead.
- Chromium only pretends to be an iPhone. What depends on Safari has to be checked on a real one.
  Playwright's WebKit (`npx playwright install webkit`, then `test.use({ browserName: "webkit" })`) has the engine of Safari, and
  shows some of it on a computer, such as the frames that a fade misses.
- `npm run dev` talks to the live accounts, and nobody can sign in there from a new browser: App Check refuses it
  ("App attestation failed" in the console). The console also shows this browser's debug token. Add it once in the
  Firebase console, under App Check, "Manage debug tokens". `/design/all` needs no account.
- The Auth emulator allows what the real Firebase refuses: adding an email to an account that exists
  (`linkWithCredential` with a password). Every test passed while no phone player could add their email. Taking an
  email off (`unlink`) also works there, while the real one leaves it on the account. The API does both now, and the
  tests refuse them to the app. So try whatever changes an account's email on the real Firebase too. The API's
  repository has the list, in `docs/testing.md`.
