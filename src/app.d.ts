// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces

declare global {
  /** Chrome's `beforeinstallprompt` event, which TypeScript doesn't know. */
  interface InstallPromptEvent extends Event {
    prompt(): Promise<unknown>
  }

  namespace App {
    // interface Error {}
    // interface Locals {}
    // interface PageData {}
    interface PageState {
      /** Join game, in the new look: the list of public games that is shown whole. */
      publicGames?: "join" | "watch"
      /** My profile: what was opened from it, and how many steps back My profile is. */
      stats?: { view: "leaderboard" | "player"; playerId?: string; depth: number }
    }
    // interface Platform {}
  }

  interface Window {
    /** Turns on the App Check debug provider, see https://firebase.google.com/docs/app-check/web/debug-provider */
    FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string
    /** Set while the browser can install the app, by app.html (see install.ts) */
    installPrompt?: InstallPromptEvent
  }
}

export {}
