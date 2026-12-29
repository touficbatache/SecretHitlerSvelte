import {
  type Database,
  type DatabaseReference,
  type DataSnapshot,
  onValue,
  ref as dbRef,
  serverTimestamp,
  set as write,
  type Unsubscribe,
} from "firebase/database"
import { derived, get, readable, type Readable } from "svelte/store"

import { serverNow } from "$lib/clock"
import { signedInUserId } from "$lib/firebase"
import {
  isReactionName,
  REACTION_MS,
  type ReactionName,
  type Reactions,
  type ReactionStage,
  reactionStage,
  type ShownReaction,
} from "$lib/reactions"

/** A player's last reaction, as they wrote it: each one takes the place of the one before. */
interface StoredReaction {
  name: string
  /** Server time, in milliseconds. */
  at: number
}

/**
 * The reactions of a game's players. They don't go through the API: each player writes their own in
 * the database, and its rules check who may send what, and how often (see "Reactions" in the API's
 * README).
 *
 * The app only listens while something shows them. Whoever comes back doesn't see the old ones.
 *
 * @param getDatabase - the Realtime Database, read lazily since it only exists in the browser.
 * @param gameCode - the code of the game.
 */
export function liveReactions(
  getDatabase: () => Database,
  gameCode: Readable<string | undefined>,
): Reactions {
  const stage: ReactionStage = reactionStage(signedInUserId)

  function listen(code: string): Unsubscribe {
    const seen: Map<string, number> = new Map()

    function read(snapshot: DataSnapshot) {
      for (const [playerId, reaction] of Object.entries<StoredReaction>(snapshot.val() ?? {})) {
        const isNew: boolean = seen.get(playerId) !== reaction.at
        seen.set(playerId, reaction.at)
        const isOld: boolean = serverNow() - reaction.at > REACTION_MS
        // This player's own shows as soon as they send it
        if (!isNew || isOld || playerId === signedInUserId()) continue
        if (isReactionName(reaction.name)) stage.show(playerId, reaction.name)
      }
    }

    return onValue(dbRef(getDatabase(), `reactions/${code}`), read, (error) =>
      // Expected once the game is gone, or no longer public for someone who watches it
      console.debug("Can't read the reactions:", error),
    )
  }

  const shown: Readable<readonly ShownReaction[]> = derived(
    gameCode,
    ($gameCode, set) => {
      if ($gameCode === undefined) {
        set([])
        return
      }
      const stopShowing: () => void = stage.shown.subscribe(set)
      const stopListening: Unsubscribe = listen($gameCode)
      return () => {
        stopListening()
        stopShowing()
        stage.remove()
      }
    },
    [] as readonly ShownReaction[],
  )

  const isOnline: Readable<boolean> = readable(true, (set) =>
    onValue(dbRef(getDatabase(), ".info/connected"), (snapshot) => set(snapshot.val() === true)),
  )

  function send(name: ReactionName) {
    const code: string | undefined = get(gameCode)
    const userId: string | undefined = signedInUserId()
    if (code === undefined || userId === undefined) return
    // Without a connection, the database would keep it and send it once its moment has passed
    if (stage.isShowing(userId) || !get(isOnline)) return

    stage.show(userId, name)
    const ownRef: DatabaseReference = dbRef(getDatabase(), `reactions/${code}/${userId}`)
    write(ownRef, { name, at: serverTimestamp() }).catch((error) => {
      // The game went on in the meantime, and this player may no longer react: nobody else saw it
      console.debug("Reaction not sent:", error)
      stage.remove(userId)
    })
  }

  return { shown, isOnline, send }
}
