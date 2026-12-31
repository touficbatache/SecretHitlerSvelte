# Secret Hitler - SvelteKit Frontend

This project is the frontend for the Secret Hitler game, intended to be deployed to Firebase Hosting. It is written in SvelteKit and is designed to work with the backend, deployed to Firebase Functions.

It's a static single-page app: everything runs in the browser, and Firebase Hosting only serves
files. The browser signs in with Firebase Authentication, reads the game from the Realtime
Database, and plays moves through the backend's API. What protects the data is the database's
security rules and the API, which check the login on every read and request.

Secret Hitler Firebase : https://github.com/touficbatache/SecretHitlerFirebase

![Four phones: the home page, the reactions of a game, a vote, and a liberal win](docs/pictures/phones-1.jpg)

![Four phones: how to play, the games to join or watch, a player's statistics, and their best moments](docs/pictures/phones-2.jpg)

![Six computers: the home page, the games to join or watch, a game, how to play, a player's profile, and a fascist win](docs/pictures/computers.jpg)

## Credits and licence

This is a free, open-source adaptation of [Secret Hitler](https://www.secrethitler.com), a board
game by Goat, Wolf, & Cabbage, adapted for the screen. This project isn't affiliated with them or
endorsed by them. Like the original game, it is licensed under
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) (see `LICENSE.md`).

## Prerequisites

Before getting started, make sure you have the following installed:

- Node.js
- npm

## Installation

```bash
git clone https://github.com/touficbatache/SecretHitlerSvelte.git
cd SecretHitlerSvelte
npm install
```

### Firebase configuration

To configure the project, you need to set up Firebase Hosting, in the same Firebase project as the backend.

**I - First, you will need to install the Firebase CLI using the following command:**

```shell
npm install -g firebase-tools
```

**Note:** The `-g` flag installs a package (here Firebase CLI) globally, which allows you
to call it from any command line on your local computer.

**II - Then, you'll have to create a Firebase project with the following features turned on:**

- Authentication, with the "Phone", "Email/Password" and "Google" sign-in methods
- AppCheck
- Realtime Database
- Hosting

and login:

```shell
firebase login
```

**III - Link the project you just created by running the following command:**

```shell
npm run link --project=[PROJECTNAME]
```

This will create a `.firebaserc` file in the root directory of the project, which will contain the project name you just linked.

It will also create 3 `.env` files alongside the `.firebaserc` file:

- 1 `.env` file for the local environment
- 2 `.env.<alias>` files as:
  - `.env.dev` for the remote development environment
  - `.env.prod` for the remote production environment

**IV - Set correct environment variables**

Make sure to fill in the correct values for the environment variables in your `.env.<alias>` (`.env.dev` or `.env.prod`) files.

## Run locally

To run the project locally, you need to set the correct environment variable values for development in `.env`.

Then execute the following command:

```shell
npm run dev
```

## Tests

Unit tests (game helpers, no browser):

```shell
npm test
```

End-to-end tests run the app in Chromium against the Firebase auth and database emulators, with two
players signed in through the real login page. Game states are written straight into the database
emulator, and a small fake replaces the game API (`tests/e2e/fake-api.ts`). They need the Firebase CLI
(`npm install -g firebase-tools`, which needs Java for the emulators) and Playwright's Chromium
(`npx playwright install chromium`):

```shell
npm run test:e2e
```

`npm run test:e2e:old` runs the same tests in the old look, which is still in the code but which nobody
sees any more (see [`docs/old-look.md`](docs/old-look.md)).

`tests/e2e/database.rules.json` is a copy of the backend's `database.rules.json`: update it when those
rules change.

### Full games

`tests/full-game` plays three whole games through the screens, with one browser per player, against
the real game API and the real database rules. After every move, it compares every screen with the
others and with the server's copy of the game, and checks that no player was sent something they may
not know: a role, the draw pile, someone else's cards or an open vote. It also merges the two accounts
of one player, which only the real API can do.

It needs what the end-to-end tests need, plus the API's repository
([SecretHitlerFirebase](https://github.com/touficbatache/SecretHitlerFirebase)) next to this one, with
its functions installed and built:

```shell
(cd ../SecretHitlerFirebase/functions && npm install && npm run build)
npm run test:full
```

If the API is elsewhere, give its folder: `SERVER_DIR=/path/to/SecretHitlerFirebase npm run test:full`.
The players really log in, so `DEV=true` can't be in the API's `functions/.env` or `functions/.env.local`.

### On GitHub

GitHub Actions runs the lint (`npm run lint`), the type check (`npm run check`), the build, the unit
tests and the end-to-end tests on every pull request (`.github/workflows/ci.yml`). The full games run at
the same time in their own workflow (`.github/workflows/full-games.yml`), against the API's `master`.
"Play full games" (`full-game.yml`) can also be started by hand from the Actions tab, with another
branch of the API. For now the games neither stop nor delay a deploy: to change that once they have
proved stable, call them from a job of `ci.yml` instead, and add that job to the `needs` of the deploy
job.

After a merge, only code that wasn't tested yet is tested again: see "What GitHub runs" in
[`docs/testing.md`](docs/testing.md).

## Deploy

Every merge to `master` deploys itself, unless it only changes documentation. Once the checks and the
end-to-end tests have passed, on the pull request or after the merge, GitHub Actions builds the static app with the production settings and deploys it to Firebase Hosting
(`.github/workflows/ci.yml`). The game API ([SecretHitlerFirebase](https://github.com/touficbatache/SecretHitlerFirebase))
deploys the same way from its own repository: merge the two halves of a change that needs both
together.

### One-time setup

1. Follow "Continuous deployment: one-time setup" in the
   [SecretHitlerFirebase README](https://github.com/touficbatache/SecretHitlerFirebase#continuous-deployment-one-time-setup).
   It creates the keyless login both repositories use.
2. In this repository on GitHub (Settings, Secrets and variables, Actions):

   - **Variables:** the same `FIREBASE_PROJECT`, `GCP_WORKLOAD_IDENTITY_PROVIDER` and
     `GCP_SERVICE_ACCOUNT` as the API's repository.
   - **Variables** for the app's settings (see `example.env`), all public since they end up in
     the built app:

     - `PUBLIC_API_URL`: the API, e.g.
       `https://europe-west1-[project-id].cloudfunctions.net/api/`
     - `PUBLIC_FIREBASE_CONFIG`: the Firebase project's web config, as JSON on one line
     - `PUBLIC_RECAPTCHA_SITE_KEY`: the reCAPTCHA Enterprise site key

     The deploy writes them to `.env.prod`, with `PUBLIC_DEBUG=false` and
     `PUBLIC_USE_EMULATORS=false`, and builds with it, as `npm run deploy:prod` does.

3. For Google sign-in, in the Google Cloud console (Google Auth Platform, Clients, the project's web
   client), the "Authorized redirect URIs" need `https://[address]/__/auth/handler` for each address
   in `src/lib/live_site.ts`: the live app signs in with Google on its own address.

A deploy with a missing setting fails with a message naming it.

### Roll back

If a deploy breaks the app, there are two ways back:

- **Revert the merge on GitHub** (the "Revert" button of the pull request, then merge the pull
  request it creates). The older app goes through the tests and deploys itself, and `master` matches
  what is live again.
- **Roll back the app alone, at once:** in the Firebase console, open Hosting, then the release
  history, and choose "Roll back" on an earlier release. `master` still has the broken change, so
  revert it too: otherwise the next merge puts it back online.

Neither touches the game API, which rolls back from its own repository, nor the games in progress.

### Deploy by hand

Set the values for the development or production environment in `.env.dev` or `.env.prod`. The
build uses them through Vite's modes (`vite build --mode prod` reads `.env.prod`).

Then build and deploy to the development or the production environment:

```shell
npm run deploy:dev
npm run deploy:prod
```
