import * as ApiClient from "$lib/api_client"
import { authErrorCode } from "$lib/auth_errors"
import { signedInUserId } from "$lib/firebase"
import { openOtherAccount, type OtherAccount } from "$lib/other_account"
import type { User } from "$lib/user"

/** What the API's refusals are called when they come from Firebase, see auth_errors.ts. */
const FIREBASE_CODES: Record<string, string> = {
  NETWORK: "auth/network-request-failed",
  RECENT_SIGN_IN_REQUIRED: "auth/requires-recent-login",
}

/**
 * Gives the signed-in player's account the verified email of the account that was just merged into it,
 * with a password. The API does it, because Firebase refuses it to the app. Their id stays the same.
 *
 * That ends the player's sessions, so this one is replaced: the app doesn't notice. If the API's
 * answer was lost, signing in tells whether the email was added all the same.
 *
 * @returns false if the API doesn't know of such a merge, or if the email was taken since. Nothing has
 * changed then.
 * @throws an error with Firebase's code, see auth_errors.ts. The same call can be made again.
 */
export async function addMergedEmail(email: string, password: string): Promise<boolean> {
  const uid: string | undefined = signedInUserId()
  const { success, error } = await ApiClient.addMergedEmail(email, password)
  if (success?.emailVerified === false) return false

  const refusal: Error | undefined =
    error && Object.assign(new Error(error.message), { code: FIREBASE_CODES[error.code] })
  if (error?.code === "RECENT_SIGN_IN_REQUIRED") throw refusal

  const account: OtherAccount = openOtherAccount()
  try {
    const user: User = await account.signInWithPassword(email, password)
    if (user.uid !== uid) throw new Error("Another account has this email")
    await account.useInApp()
  } catch (e) {
    if (refusal !== undefined) throw refusal
    // The account already had a verified email, added in another tab: this session goes on
    if (!["auth/invalid-credential", "auth/wrong-password"].includes(authErrorCode(e) ?? ""))
      throw e
  } finally {
    account.close()
  }
  return true
}
