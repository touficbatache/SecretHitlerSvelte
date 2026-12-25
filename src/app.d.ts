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
    // interface Platform {}
  }

  interface Window {
    /** Turns on the App Check debug provider, see https://firebase.google.com/docs/app-check/web/debug-provider */
    FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string
    /** The login page's invisible reCAPTCHA, see https://firebase.google.com/docs/auth/web/phone-auth */
    recaptchaVerifier?: import("firebase/auth").RecaptchaVerifier
    /** Set while the browser can install the app, by app.html (see install.ts) */
    installPrompt?: InstallPromptEvent
  }
}

export {}
