import { deleteApp, type FirebaseApp, initializeApp } from "firebase/app"
import {
  type Auth,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  getAdditionalUserInfo,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateCurrentUser,
  type User as FirebaseUser,
  type UserCredential,
} from "firebase/auth"

import { isSameEmail } from "$lib/account"
import { app, removeEmail } from "$lib/firebase"
import { type User, userFromAccount } from "$lib/user"

/** A sign-in to a second account of the player, while they stay signed in to the app's. */
export interface OtherAccount {
  /** Resolves once the Google window can open at once: browsers block one that opens later. */
  readonly isReady: Promise<void>
  /** @throws Firebase's error, see auth_errors.ts */
  signInWithPassword(email: string, password: string): Promise<User>
  /**
   * Opens the Google window. To call directly in a click.
   *
   * @returns undefined if the player chose a Google account that uses another email
   * @throws Firebase's error, see auth_errors.ts
   */
  signInWithGoogle(email: string): Promise<User | undefined>
  /** Proves to the API that the player holds this account. */
  idToken(): Promise<string>
  /** Takes the email off this account, so another one can have it (see removeEmail). */
  freeEmail(): Promise<boolean>
  /** Signs the player in to this account in the app, in place of the one they had there. */
  useInApp(): Promise<void>
  /** Forgets the sign-in. To call once it isn't needed any more. */
  close(): void
}

let appCount: number = 0

/**
 * Prepares a sign-in to another account. It has a Firebase app of its own, kept in memory only:
 * the player stays signed in to theirs, and nothing of the other one is left on the device.
 */
export function openOtherAccount(): OtherAccount {
  const { emulatorConfig } = getAuth(app)
  const otherApp: FirebaseApp = initializeApp(app.options, `other-account-${++appCount}`)
  const auth: Auth = initializeAuth(otherApp, {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  })
  if (emulatorConfig !== null) {
    const { protocol, host, port } = emulatorConfig
    connectAuthEmulator(auth, `${protocol}://${host}:${port}`, { disableWarnings: true })
  }

  let account: FirebaseUser | undefined

  function signedInAccount(): FirebaseUser {
    if (account === undefined) throw new Error("Nobody is signed in to the other account")
    return account
  }

  return {
    isReady: auth.authStateReady(),

    async signInWithPassword(email, password) {
      account = (await signInWithEmailAndPassword(auth, email, password)).user
      return userFromAccount(account)
    },

    async signInWithGoogle(email) {
      const provider: GoogleAuthProvider = new GoogleAuthProvider()
      provider.setCustomParameters({ login_hint: email })
      // Nothing may be awaited before this
      const result: UserCredential = await signInWithPopup(auth, provider)
      if (!isSameEmail(email, result.user.email ?? "")) {
        // Firebase has just made an account for it, which nobody asked for
        if (getAdditionalUserInfo(result)?.isNewUser) {
          await result.user.delete().catch(console.error)
        }
        return undefined
      }
      account = result.user
      return userFromAccount(account)
    },

    idToken: async () => signedInAccount().getIdToken(),
    freeEmail: async () => removeEmail(signedInAccount()),
    useInApp: async () => updateCurrentUser(getAuth(app), signedInAccount()),
    close: () => void deleteApp(otherApp).catch(console.error),
  }
}
