import { initializeApp, type FirebaseApp } from "firebase/app"
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check"
import {
  type AuthError,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  type OAuthCredential,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithPopup,
  signInWithRedirect,
  signOut as _signOut,
  unlink,
  updateProfile,
  type User as FirebaseUser,
  verifyBeforeUpdateEmail,
} from "firebase/auth"
import { connectDatabaseEmulator, getDatabase, type Database } from "firebase/database"

import { browser } from "$app/environment"
import { invalidateAll } from "$app/navigation"
import { isSameEmail } from "$lib/account"
import { authErrorCode } from "$lib/auth_errors"
import type { AppConfig } from "$lib/config"
import { type GoogleWay, googleWay } from "$lib/google_sign_in"
import { currentDevice } from "$lib/install"
import {
  clearLocalSession,
  forgetKeptNickname,
  keepNickname,
  readKeptNickname,
  rememberLinkSentTo,
  startLocalSession,
} from "$lib/local_session"
import { readNicknameCopy, saveNicknameCopy } from "$lib/saved_nickname"
import { type User, userFromAccount } from "$lib/user"

// The emulators listen on IPv4 only, and "localhost" may resolve to IPv6 first
const EMULATOR_HOST: string = "127.0.0.1"

// Initialize Firebase
export let app: FirebaseApp
export let rtdb: Database

/** Starts the Firebase client, once: later calls do nothing. */
export function initializeFirebase(config: AppConfig): void {
  if (!browser) {
    throw new Error("Can't use the Firebase client on the server.")
  }
  if (app) return

  app = initializeApp(config.firebaseAppConfig)
  if (config.debugMode) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true
  }
  if (config.useEmulators) {
    // Local Firebase emulators, on their default ports. They don't check App Check tokens.
    connectAuthEmulator(getAuth(app), `http://${EMULATOR_HOST}:9099`, { disableWarnings: true })
  } else {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(config.recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    })
  }
  // No real SMS or reCAPTCHA in debug mode, nor with the emulators (codes are read from them)
  if (config.debugMode || config.useEmulators) {
    getAuth(app).settings.appVerificationDisabledForTesting = true
  }
  rtdb = getDatabase(app)
  if (config.useEmulators) {
    connectDatabaseEmulator(rtdb, EMULATOR_HOST, 9000)
  }
}

/**
 * The signed-in player, once Firebase has restored the login saved in this browser, or undefined
 * when nobody is signed in.
 */
export async function currentUser(): Promise<User | undefined> {
  const auth: ReturnType<typeof getAuth> = getAuth(app)
  await auth.authStateReady()
  const user: FirebaseUser | null = auth.currentUser
  if (user === null) return undefined
  await bringBackNickname(user)
  return userFromAccount(user)
}

/**
 * Gives players their nickname back once Google has replaced it, and otherwise keeps the copy that
 * this needs up to date (see saved_nickname.ts). Never throws.
 */
async function bringBackNickname(user: FirebaseUser): Promise<void> {
  const { name, googleName }: User = userFromAccount(user)
  if (name !== undefined) {
    void saveNicknameCopy(rtdb, user.uid, name)
    return
  }
  if (googleName === undefined) return
  const nickname: string | undefined = await readNicknameCopy(rtdb, user.uid)
  // One that is also their Google name wouldn't count, and they may have chosen another meanwhile
  if (nickname === undefined || nickname === googleName) return
  if (userFromAccount(user).name !== undefined) return
  try {
    await updateProfile(user, { displayName: nickname })
  } catch (error) {
    console.error(error)
  }
}

/**
 * The signed-in player's ID token, or undefined when nobody is signed in. Firebase keeps it and
 * renews it when it has expired, so this is the one to send with a request: a copy kept
 * elsewhere expires after an hour. `forceRefresh` asks for a new one, after the API refused it.
 */
export async function idToken(forceRefresh: boolean = false): Promise<string | undefined> {
  return getAuth(app).currentUser?.getIdToken(forceRefresh)
}

/**
 * Reloads the app's data when the login changes: sign-in, sign-out, and the token renewed about
 * every hour. The reload reads the player again (see +layout.ts). When a player signs out, or
 * another account takes their place, what this browser remembers of them is forgotten first.
 *
 * Call it once the app is running: Firebase reports the current login right away, which the
 * layout's load already read, so that first report is skipped, unless it gave the player their
 * nickname back. Returns the unsubscribe function.
 */
export function listenForAuthChanges(): () => void {
  let first: boolean = true
  let uid: string | undefined
  return onIdTokenChanged(
    getAuth(app),
    async (user) => {
      // Not when only the token is new: a tab that was asleep may renew the previous player's
      if (user !== null && user.uid !== uid) startLocalSession(user.uid)
      uid = user?.uid
      const isFirst: boolean = first
      first = false
      const isNameRestored: boolean = user !== null && (await restoreNickname(user))
      // The next screen says that the link was sent
      await accountCreation
      if (isFirst && !isNameRestored) return
      if (user === null) clearLocalSession()
      await invalidateAll()
    },
    (err) => console.error(err.message),
  )
}

/**
 * Saves the player's nickname, and reloads the app's data to show it. Never throws: resolves to
 * whether it was saved (a failure is logged), so a form can always let the player try again.
 */
export async function setUserName(name: string): Promise<boolean> {
  const user: FirebaseUser | null = getAuth(app).currentUser
  if (user === null) {
    console.error("Current user cannot be found")
    return false
  }
  try {
    await updateProfile(user, { displayName: name })
  } catch (error) {
    console.error(error)
    return false
  }
  await invalidateAll()
  return true
}

/**
 * Firebase can erase the nickname when it adds an email. This saves it again, also when the answer
 * to adding the email was lost. Never throws: resolves to whether it was saved. At worst the
 * player is asked for a nickname again.
 */
async function restoreNickname(user: FirebaseUser): Promise<boolean> {
  const name: string | undefined = readKeptNickname(user.uid)
  if (name === undefined || user.displayName !== null) return false
  try {
    await updateProfile(user, { displayName: name })
  } catch (error) {
    console.error(error)
    return false
  }
  forgetKeptNickname()
  return true
}

/** The signed-in account, for the changes below. */
function signedInAccount(): FirebaseUser {
  const user: FirebaseUser | null = getAuth(app).currentUser
  if (user === null) throw new Error("Nobody is signed in")
  return user
}

/** The last account being created, link included. It never fails. */
let accountCreation: Promise<void> = Promise.resolve()

/**
 * Creates an account, signs the player in to it, and sends the link that verifies its email. If
 * the link can't be sent, the screen that waits for it has a button to send it again.
 *
 * @throws Firebase's error, see auth_errors.ts
 */
export function createAccount(email: string, password: string): Promise<void> {
  const creation: Promise<void> = (async () => {
    const { user } = await createUserWithEmailAndPassword(getAuth(app), email, password)
    try {
      await sendEmailVerification(user)
      if (user.email !== null) rememberLinkSentTo(user.email)
    } catch (error) {
      console.error("Couldn't send the link:", error)
    }
  })()
  accountCreation = creation.catch(() => undefined)
  return creation
}

/**
 * Signs the player in with a Google account, which they choose in a window, or on a page that
 * takes the app's place (see google_sign_in.ts). To call directly in a click, or the browser
 * blocks the window.
 *
 * @param canLeave whether the app can still be replaced by Google's page, once a window is blocked
 * @throws Firebase's error, see auth_errors.ts. It can never come if the browser doesn't say that
 * the window was closed. The errors of the page come later, see googlePageError.
 */
export async function signInWithGoogle(canLeave: () => boolean): Promise<void> {
  const provider: GoogleAuthProvider = new GoogleAuthProvider()
  // Without this, Google doesn't ask when the browser only knows one account
  provider.setCustomParameters({ prompt: "select_account" })
  const way: (isWindowBlocked: boolean) => GoogleWay = (isWindowBlocked) =>
    googleWay(currentDevice(), app.options.authDomain === window.location.host, isWindowBlocked)

  // Nothing may be awaited before this
  if (way(false) === "page") return signInWithRedirect(getAuth(app), provider)
  try {
    await signInWithPopup(getAuth(app), provider)
  } catch (error) {
    if (authErrorCode(error) !== "auth/popup-blocked" || way(true) !== "page" || !canLeave()) {
      throw error
    }
    await signInWithRedirect(getAuth(app), provider)
  }
}

/**
 * What went wrong on Google's page, if the app comes back from it (see signInWithGoogle), or
 * undefined. When nothing did, the player is already signed in.
 */
export async function googlePageError(): Promise<unknown> {
  try {
    await getRedirectResult(getAuth(app))
    return undefined
  } catch (error) {
    return error
  }
}

/**
 * Lets the player sign in with this email and password too. Their id stays, and so do their games.
 * Their other devices may be signed out.
 *
 * The email starts unverified, so only add one that the player has already verified on another
 * account (see EmailGate.svelte), and then ask the API to mark it as verified. When someone signs in
 * with Google, Firebase gives them the account that has their email unverified, and takes its
 * password and phone number off it: with a mistyped email, that would be a stranger.
 *
 * @throws Firebase's error, see auth_errors.ts
 */
export async function addEmail(email: string, password: string): Promise<void> {
  const user: FirebaseUser = signedInAccount()
  // The nickname may have changed on another device since the app was opened
  await user.reload()
  if (user.displayName !== null) keepNickname(user.uid, user.displayName)
  await linkWithCredential(user, EmailAuthProvider.credential(email, password))
  await restoreNickname(user)
}

/**
 * Takes the email and its password off an account, which must have a phone number to sign in with.
 * Can be called again if it failed halfway.
 *
 * @param user the signed-in player's account, unless another one is given
 * @returns whether the account has no email any more. One that also opens with Google keeps its
 * email, so nothing is changed then.
 * @throws Firebase's error, see auth_errors.ts
 */
export async function removeEmail(user: FirebaseUser = signedInAccount()): Promise<boolean> {
  const hasMethod: (id: string) => boolean = (id) =>
    user.providerData.some(({ providerId }) => providerId === id)
  if (hasMethod(GoogleAuthProvider.PROVIDER_ID)) return false
  if (hasMethod(EmailAuthProvider.PROVIDER_ID)) {
    await unlink(user, EmailAuthProvider.PROVIDER_ID)
  }
  // Without this, the account still shows its old email
  await user.reload()
  return user.email === null
}

/**
 * Lets the player sign in with a Google account too, which they choose in a window. Their id and
 * their nickname stay. To call directly in a click, or the browser blocks the window.
 *
 * @throws Firebase's error, see auth_errors.ts. It can never come if the browser doesn't say that
 * the window was closed.
 */
export async function addGoogle(): Promise<void> {
  const provider: GoogleAuthProvider = new GoogleAuthProvider()
  // Without this, Google doesn't ask when the browser only knows one account
  provider.setCustomParameters({ prompt: "select_account" })
  // Nothing may be awaited before this
  await linkWithPopup(signedInAccount(), provider)
  await invalidateAll()
}

/** The Google account that addGoogle couldn't add, because another account has it. */
export interface TakenGoogleAccount {
  email: string | undefined
  /** Adds it without another window, once the other account doesn't have it any more. */
  credential: OAuthCredential | undefined
}

/** @param error what addGoogle threw */
export function takenGoogleAccount(error: unknown): TakenGoogleAccount {
  const authError: AuthError = error as AuthError
  return {
    email: authError.customData?.email,
    credential: GoogleAuthProvider.credentialFromError(authError) ?? undefined,
  }
}

/**
 * Adds a Google account that addGoogle couldn't add at first.
 *
 * @throws Firebase's error, see auth_errors.ts
 */
export async function addFreedGoogle(credential: OAuthCredential): Promise<void> {
  try {
    await linkWithCredential(signedInAccount(), credential)
  } catch (e) {
    // By another tab, or by a first try whose answer was lost
    if (authErrorCode(e) !== "auth/provider-already-linked") throw e
  }
  await invalidateAll()
}

/**
 * Verifies the account's email without a link: Google knows that the player has it. To call
 * directly in a click, or the browser blocks the window. The account also opens with Google then.
 * If its email still isn't verified, it doesn't.
 *
 * @param user the signed-in player's account, unless another one is given
 * @returns whether the email is verified, or uses another address than the Google account
 * @throws Firebase's error, see auth_errors.ts. It can never come if the browser doesn't say that
 * the window was closed.
 */
export async function verifyEmailWithGoogle(
  user: FirebaseUser = signedInAccount(),
): Promise<"verified" | "notVerified" | "otherEmail"> {
  const provider: GoogleAuthProvider = new GoogleAuthProvider()
  provider.setCustomParameters({ login_hint: user.email ?? "" })
  // Nothing may be awaited before this
  await linkWithPopup(user, provider)
  await user.reload()
  if (user.emailVerified) return "verified"

  const { email, googleEmail } = userFromAccount(user)
  await removeGoogle(user)
  return isSameEmail(email, googleEmail ?? "") ? "notVerified" : "otherEmail"
}

/** Takes the Google account off an account, if it has one. */
export async function removeGoogle(user: FirebaseUser = signedInAccount()): Promise<void> {
  if (user.providerData.some(({ providerId }) => providerId === GoogleAuthProvider.PROVIDER_ID)) {
    await unlink(user, GoogleAuthProvider.PROVIDER_ID)
  }
}

/**
 * Sends a link to a new email. The account keeps the current one until the player opens it, which
 * can sign them out. Firebase doesn't say if another account has the new one: no link comes then.
 *
 * @throws Firebase's error, see auth_errors.ts
 */
export async function sendEmailChangeLink(newEmail: string): Promise<void> {
  await verifyBeforeUpdateEmail(signedInAccount(), newEmail)
}

/**
 * Sends a link to the account's own email, to choose a new password. Opening it can sign the player
 * out.
 *
 * @throws Firebase's error, see auth_errors.ts
 */
export async function sendPasswordResetLink(): Promise<void> {
  const { email } = signedInAccount()
  if (email === null) throw new Error("The account has no email")
  await sendPasswordResetEmail(getAuth(app), email)
}

/**
 * @param user the signed-in player's account, unless another one is given
 * @throws Firebase's error, see auth_errors.ts
 */
export async function sendVerificationLink(user: FirebaseUser = signedInAccount()): Promise<void> {
  await sendEmailVerification(user)
}

/**
 * Asks Firebase for the account as it is now: opening the link of an email changes it without
 * telling the app. The app's data then reloads by itself (see listenForAuthChanges).
 *
 * @param user the signed-in player's account, unless another one is given
 * @throws Firebase's error, see auth_errors.ts
 */
export async function refreshAccount(user: FirebaseUser = signedInAccount()): Promise<User> {
  await user.reload()
  // The current token would keep saying that the email isn't verified, for up to an hour
  if (user.emailVerified) await user.getIdToken(true)
  return userFromAccount(user)
}

/** Signs the player out. Resolves once it is done, or has failed (which is only logged). */
export async function signOut(): Promise<void> {
  // Success is handled by auth change listener
  await _signOut(getAuth(app)).catch((reason) => {
    console.error(reason)
  })
}

/** The signed-in player's id, or undefined when nobody is (or until the session is restored). */
export function signedInUserId(): string | undefined {
  return app === undefined ? undefined : getAuth(app).currentUser?.uid
}
