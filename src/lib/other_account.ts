import { deleteApp, type FirebaseApp, initializeApp } from "firebase/app"
import {
  type Auth,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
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

import {
  app,
  refreshAccount,
  removeGoogle,
  sendVerificationLink,
  verifyEmailWithGoogle,
} from "$lib/firebase"
import { removeEmail } from "$lib/remove_email"
import { type User, userFromAccount } from "$lib/user"

/** A sign-in to a second account of the player, while they stay signed in to the app's. */
export interface OtherAccount {
  /** Resolves once the Google window can open at once: browsers block one that opens later. */
  readonly isReady: Promise<void>
  /**
   * Creates an account and signs in to it.
   *
   * @throws Firebase's error, see auth_errors.ts
   */
  createAccount(email: string, password: string): Promise<User>
  /** @throws Firebase's error, see auth_errors.ts */
  signInWithPassword(email: string, password: string): Promise<User>
  /**
   * Opens the Google window. To call directly in a click.
   *
   * @param email the one to choose there
   * @param isRight whether this is the account that the player has to sign in to
   * @returns undefined if they chose a Google account that opens another one, or none
   * @throws Firebase's error, see auth_errors.ts
   */
  signInWithGoogle(email: string, isRight: (user: User) => boolean): Promise<User | undefined>
  /** Proves to the API that the player holds this account. */
  idToken(): Promise<string>
  // The same as in firebase.ts, for this account
  refresh(): Promise<User>
  sendVerificationLink(): Promise<void>
  verifyEmailWithGoogle(): ReturnType<typeof verifyEmailWithGoogle>
  removeGoogle(): Promise<void>
  /**
   * Deletes the account if createAccount made it, unless someone may be using it by now: the email
   * was verified, or Google was added. Never throws: at worst an empty one is left.
   */
  deleteIfNew(): Promise<void>
  /** Takes the email off this account, so another one can have it (see remove_email.ts). */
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
  let isNew: boolean = false

  function signedInAccount(): FirebaseUser {
    if (account === undefined) throw new Error("Nobody is signed in to the other account")
    return account
  }

  return {
    isReady: auth.authStateReady(),

    async createAccount(email, password) {
      account = (await createUserWithEmailAndPassword(auth, email, password)).user
      isNew = true
      return userFromAccount(account)
    },

    async signInWithPassword(email, password) {
      account = (await signInWithEmailAndPassword(auth, email, password)).user
      return userFromAccount(account)
    },

    async signInWithGoogle(email, isRight) {
      const provider: GoogleAuthProvider = new GoogleAuthProvider()
      provider.setCustomParameters({ login_hint: email })
      // Nothing may be awaited before this
      const result: UserCredential = await signInWithPopup(auth, provider)
      const user: User = userFromAccount(result.user)
      if (!isRight(user)) {
        // Firebase has just made an account for it, which nobody asked for
        if (getAdditionalUserInfo(result)?.isNewUser) {
          await result.user.delete().catch(console.error)
        }
        return undefined
      }
      account = result.user
      return user
    },

    idToken: async () => signedInAccount().getIdToken(),
    refresh: async () => refreshAccount(signedInAccount()),
    sendVerificationLink: async () => sendVerificationLink(signedInAccount()),
    // Not `async`: the window has to open during the click
    verifyEmailWithGoogle: () => verifyEmailWithGoogle(signedInAccount()),
    removeGoogle: async () => removeGoogle(signedInAccount()),
    deleteIfNew: async () => {
      if (!isNew) return
      try {
        const { emailVerified, signInMethods } = await refreshAccount(signedInAccount())
        if (emailVerified || signInMethods.includes("google.com")) return
        await signedInAccount().delete()
      } catch (e) {
        console.error(e)
      }
    },
    freeEmail: async () => removeEmail(signedInAccount()),
    useInApp: async () => updateCurrentUser(getAuth(app), signedInAccount()),
    close: () => void deleteApp(otherApp).catch(console.error),
  }
}
