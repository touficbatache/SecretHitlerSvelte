/** Firebase's error codes for signing in, and what to tell the player. */
const TEXTS: Record<string, string> = {
  // Phone
  "auth/invalid-phone-number": "Please enter a valid phone number",
  "auth/invalid-verification-code": "Invalid OTP",
  "auth/code-expired": "This OTP is too old. Reload the page to get a new one.",

  // Email. Firebase doesn't say whether the email or the password is wrong.
  "auth/invalid-credential": "Wrong email or password.",
  "auth/user-not-found": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/email-already-in-use": "This email already has an account. Sign in instead.",
  "auth/invalid-email": "Enter a valid email.",
  "auth/weak-password": "Choose a longer password.",

  // Google
  "auth/account-exists-with-different-credential":
    "This email already has an account. Sign in the way you did before, then add Google in Sign-in methods.",
  "auth/credential-already-in-use":
    "This Google account already has its own Secret Hitler account.",
  "auth/popup-blocked": "Your browser blocked the Google window. Try again.",
  "auth/popup-closed-by-user": "The Google window was closed before the end. Try again.",
  // A second tap opened another window, which is the one to follow
  "auth/cancelled-popup-request": "",

  // All of them
  "auth/network-request-failed": "Couldn't connect. Check your connection.",
  "auth/too-many-requests": "Too many tries. Wait a little and try again.",
}

/** What to tell the player when signing in failed with this error. Empty for nothing. */
export function signInErrorText(error: unknown): string {
  const code: unknown = (error as { code?: unknown } | null | undefined)?.code
  return TEXTS[String(code)] ?? "Something went wrong. Try again."
}
