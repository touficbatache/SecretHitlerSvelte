import type { User as FirebaseUser } from "firebase/auth"

/** A way to sign in to an account. An account can have several. */
export type SignInMethod = "phone" | "password" | "google.com"

export interface User {
  uid: string // abcdefghijklmnopqrstuvwxyz
  /** The nickname the player chose, if they have chosen one. */
  name: string | undefined // "John Doe"
  /** The name of their Google account, if they use one. The server refuses it as a nickname. */
  googleName: string | undefined
  /** The email of that Google account. It can be another one than the account's. */
  googleEmail: string | undefined
  phoneNumber: string // "+xx xx xx xx xx", or "" without one
  email: string | undefined // "john@example.com"
  emailVerified: boolean
  signInMethods: SignInMethod[]
}

/** The player behind a Firebase account. */
export function userFromAccount(
  account: Pick<
    FirebaseUser,
    "uid" | "displayName" | "phoneNumber" | "email" | "emailVerified" | "providerData"
  >,
): User {
  const google: FirebaseUser["providerData"][number] | undefined = account.providerData.find(
    ({ providerId }) => providerId === "google.com",
  )
  const googleName: string | undefined = google?.displayName ?? undefined
  // Google gives new accounts the player's real name. They haven't chosen to show it in games.
  const hasNickname: boolean = account.displayName !== googleName

  return {
    uid: account.uid,
    name: hasNickname ? account.displayName ?? undefined : undefined,
    googleName,
    googleEmail: google?.email ?? undefined,
    phoneNumber: account.phoneNumber ?? "",
    email: account.email ?? undefined,
    emailVerified: account.emailVerified,
    signInMethods: account.providerData.map(({ providerId }) => providerId as SignInMethod),
  }
}
