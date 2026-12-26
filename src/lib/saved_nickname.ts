import { type Database, get, ref, set } from "firebase/database"

/**
 * A copy of the player's nickname, in their account (users/{uid}/nickname in the database). The
 * first time they sign in with Google to an account they already had, Firebase replaces its name
 * with their Google name: this copy is how they get their nickname back, on any device. Only they
 * can read or write it (database.rules.json).
 */

/** The app opens without waiting longer. At worst the player is asked for a nickname. */
const READ_TIMEOUT_MS: number = 3000

/** What was last saved from here, not to save the same again each time the app's data reloads. */
let lastSaved: string | undefined

/** Never throws: a failure is logged, and the next time the app opens saves it again. */
export async function saveNicknameCopy(db: Database, uid: string, nickname: string): Promise<void> {
  const saved: string = `${uid}/${nickname}`
  if (lastSaved === saved) return
  lastSaved = saved
  try {
    await set(ref(db, `users/${uid}/nickname`), nickname)
  } catch (error) {
    if (lastSaved === saved) lastSaved = undefined
    console.warn("Couldn't save a copy of the nickname:", error)
  }
}

/** The copy, or undefined without one, or if it can't be read in time. Never throws. */
export async function readNicknameCopy(db: Database, uid: string): Promise<string | undefined> {
  const timeout: Promise<undefined> = new Promise((resolve) =>
    setTimeout(() => resolve(undefined), READ_TIMEOUT_MS),
  )
  try {
    const nickname: unknown = await Promise.race([
      get(ref(db, `users/${uid}/nickname`)).then((snapshot) => snapshot.val()),
      timeout,
    ])
    return typeof nickname === "string" ? nickname : undefined
  } catch (error) {
    console.warn("Couldn't read the copy of the nickname:", error)
    return undefined
  }
}
