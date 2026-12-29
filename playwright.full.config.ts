import { defineConfig } from "@playwright/test"

/*
 * Full games: one browser per player, the real game API and the real database rules, in the
 * Firebase emulators. Run them with `npm run test:full`, which starts the emulators from the API's
 * repository (see "Full games" in the README). With `DESIGN=new`, in the new look (see
 * src/lib/new_look.ts).
 */

const APP_PORT: number = 5181
const APP_URL: string = `http://127.0.0.1:${APP_PORT}`
// Not from the helpers: they read the project's name below as soon as they are imported
const IS_NEW_LOOK: boolean = process.env.DESIGN === "new"
// Not demo-shtest: the API's repository has settings for that one, which turn its login check off
const PROJECT_ID: string = "demo-shfull"
// The helpers of the end-to-end tests read it. The workers get it too: they inherit this process'
// environment
process.env.E2E_PROJECT_ID = PROJECT_ID

const firebaseAppConfig: Record<string, string> = {
  apiKey: "demo-key",
  authDomain: `${PROJECT_ID}.firebaseapp.com`,
  databaseURL: `https://${PROJECT_ID}-default-rtdb.firebaseio.com`,
  projectId: PROJECT_ID,
  storageBucket: `${PROJECT_ID}.appspot.com`,
  messagingSenderId: "1",
  appId: "1:1:web:1",
}

export default defineConfig({
  testDir: "tests/full-game",
  // Each game has its own players, so the games can run side by side. Not on GitHub's runners: they
  // draw every page's 3D board without a graphics card, and one game is already 7 pages
  fullyParallel: true,
  workers: process.env.CI ? 1 : 2,
  reporter: "list",
  // The game's own pauses alone take a few minutes
  timeout: 15 * 60_000,
  globalSetup: "./tests/full-game/global-setup.ts",
  use: {
    baseURL: APP_URL,
    // What "New design (beta)" in the menu and an earlier visit leave in the browser (see
    // src/lib/design/open_app.ts)
    storageState: IS_NEW_LOOK
      ? {
          cookies: [],
          origins: [
            {
              origin: APP_URL,
              localStorage: [
                { name: "design", value: "new" },
                { name: "loaded", value: "yes" },
              ],
            },
          ],
        }
      : undefined,
    actionTimeout: 30_000,
    navigationTimeout: 90_000,
    screenshot: "only-on-failure",
  },
  webServer: {
    // The built app rather than the dev server: it's what players get, and up to 17 pages load it
    command: `vite build && vite preview --host 127.0.0.1 --port ${APP_PORT} --strictPort`,
    url: `${APP_URL}/login`,
    timeout: 240_000,
    env: {
      PUBLIC_API_URL: `http://127.0.0.1:5001/${PROJECT_ID}/europe-west1/api`,
      PUBLIC_DEBUG: "false",
      PUBLIC_FIREBASE_CONFIG: JSON.stringify(firebaseAppConfig),
      PUBLIC_RECAPTCHA_SITE_KEY: "unused-with-emulators",
      PUBLIC_USE_EMULATORS: "true",
    },
  },
})
