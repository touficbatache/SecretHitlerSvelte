import type { User as FirebaseUser } from "firebase/auth"

import * as ApiClient from "$lib/api_client"
import { asFirebaseError } from "$lib/auth_errors"
import { signedInAccount } from "$lib/firebase"

/**
 * Takes the email and its password off an account, which must have a phone number to sign in with. The
 * API does it: Firebase only takes the password off for the app, and nobody else could use the email.
 * Can be called again if it failed halfway.
 *
 * @param user the signed-in player's account, unless another one is given
 * @returns whether the account has no email any more. One that also opens with Google keeps its
 * email, so nothing is changed then.
 * @throws an error with Firebase's code, see auth_errors.ts
 */
export async function removeEmail(user: FirebaseUser = signedInAccount()): Promise<boolean> {
  const { success, error } = await ApiClient.removeEmail((renew) => user.getIdToken(renew))
  if (error !== undefined) throw asFirebaseError(error)
  // Without this, the account still shows its old email
  await user.reload()
  return success?.removed === true
}
