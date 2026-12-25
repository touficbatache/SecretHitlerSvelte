/** Firebase's own address of the live app. */
export const FIREBASE_ORIGIN: string = "https://secret-hitler-test-app.web.app"
/** The address to share: it opens the same app. */
export const SHARED_ORIGIN: string = "https://secrethitler.batache.com"

/**
 * The address of Google's sign-in pages (Firebase's `authDomain`): the live app's own, or the
 * configured one anywhere else. Some browsers keep the storage of two sites apart, and a sign-in
 * that leaves for another site can't come back in them. Google only accepts the addresses listed
 * in its settings (the "Authorized redirect URIs" of the project's OAuth client).
 */
export function signInDomain(origin: string, configured: string): string {
  return [FIREBASE_ORIGIN, SHARED_ORIGIN].includes(origin) ? new URL(origin).host : configured
}
