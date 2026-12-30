import type { ApiError } from "$lib/game_action"
import { accountPageName } from "$lib/new_look"

/** Firebase doesn't say whether the email or the password is wrong, or if there is no password. */
const WRONG_PASSWORD: string =
  "Wrong email or password. If you used Google with this email, continue with Google."

/** Firebase's error codes for signing in, and what to tell the player. */
const TEXTS: Record<string, string | (() => string)> = {
  // Phone
  "auth/invalid-phone-number": "Please enter a valid phone number",
  "auth/invalid-verification-code": "Invalid OTP",
  "auth/code-expired": "This OTP is too old. Reload the page to get a new one.",

  // Email
  "auth/invalid-credential": WRONG_PASSWORD,
  "auth/user-not-found": WRONG_PASSWORD,
  "auth/wrong-password": WRONG_PASSWORD,
  "auth/email-already-in-use": "This email already has an account. Sign in instead.",
  "auth/invalid-email": "Enter a valid email.",
  "auth/weak-password": "Choose a longer password.",

  // Google
  "auth/account-exists-with-different-credential": () =>
    `This email already has an account. Sign in the way you did before, then add Google in ${accountPageName()}.`,
  "auth/credential-already-in-use":
    "This Google account already has its own Secret Hitler account.",
  "auth/popup-blocked": "Your browser blocked the Google window. Try again.",
  "auth/popup-closed-by-user": "The Google window was closed before the end. Try again.",
  // A second tap opened another window, which is the one to follow
  "auth/cancelled-popup-request": "",

  // All of them
  // Accounts with a phone number confirm with an SMS instead (see EmailGate.svelte)
  "auth/requires-recent-login": "Sign out, sign in again, then come back here.",
  "auth/network-request-failed": "Couldn't connect. Check your connection.",
  "auth/too-many-requests": "Too many tries. Wait a little and try again.",
}

/** Firebase's code for this error, or undefined if it isn't one of Firebase's. */
export function authErrorCode(error: unknown): string | undefined {
  const code: unknown = (error as { code?: unknown } | null | undefined)?.code
  return typeof code === "string" ? code : undefined
}

/** What the API's refusals are called when they come from Firebase. */
const FIREBASE_CODES: Record<string, string> = {
  NETWORK: "auth/network-request-failed",
  RECENT_SIGN_IN_REQUIRED: "auth/requires-recent-login",
}

/** The API's refusal to change an account, as if Firebase had refused it. */
export function asFirebaseError({ code, message }: Pick<ApiError, "code" | "message">): Error {
  return Object.assign(new Error(message), { code: FIREBASE_CODES[code] })
}

/** What to tell the player when signing in failed with this error. Empty for nothing. */
export function signInErrorText(error: unknown): string {
  const text: string | (() => string) =
    TEXTS[authErrorCode(error) ?? ""] ?? "Something went wrong. Try again."
  return typeof text === "string" ? text : text()
}
