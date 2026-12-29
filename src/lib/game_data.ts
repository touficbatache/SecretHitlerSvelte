import {
  type Database,
  onValue,
  ref as dbRef,
  set as write,
  type Unsubscribe,
} from "firebase/database"
import { derived, type Readable, readable } from "svelte/store"

import * as ApiClient from "$lib/api_client"
import { signedInUserId } from "$lib/firebase"
import { readGameKey, rememberGameKey } from "$lib/local_session"
import type { GameStatus, GameSubStatus } from "$lib/phase"
import type { Player } from "$lib/player"
import {
  type ClosedLobby,
  type Connections,
  gameDataFromView,
  isClosedLobby,
  type StoredView,
} from "$lib/player_view"
import type { AllowedReactions } from "$lib/reactions"

export interface GameData {
  /** Which reactions this player may send now. Undefined when they can't, or only watch. */
  readonly canReact: AllowedReactions | undefined
  readonly connected: {
    [playerId: string]: boolean
  }
  readonly currentSession: GameDataSession | undefined
  readonly electionTracker: number
  /** When the game ended (server time), once it's archived. */
  readonly endedAt: number | undefined
  /** Undefined until the game starts, like the settings and the sub-status. */
  readonly gameType: GameType | undefined
  readonly isOwner: boolean
  /** Where the game is once it's archived (see archive.ts). */
  readonly key: string | undefined
  /**
   * The lobby that follows this finished game, once a player has asked for one. It may have been
   * closed since: only use it to say that there is one (see playAgain in api_client.ts).
   */
  readonly nextGameCode: string | undefined
  /** The pause the game is in, and when (server time) it moves on. See clock.ts. */
  readonly pendingTransition: PendingTransition | undefined
  /** The pictures dealt in this game, in an order that says nothing about who has which. */
  readonly pictures: string[]
  /**
   * Where this comes from. Nothing changes any more in an "archived" game. A "closed" lobby is one
   * that the server closed because nobody joined or left: this is how it was before.
   */
  readonly place: "live" | "archived" | "closed"
  readonly players: GameDataPlayers
  readonly policies: GameDataPolicies
  readonly presidentialPower: PresidentialPower | undefined
  /** Raised by 1 with every change the server makes to the game. */
  readonly rev: number
  readonly settings:
    | {
        readonly hidePicsGameInfo: boolean
        readonly skipLongIntro: boolean
      }
    | undefined
  readonly specialElectionPlayer: string | undefined
  readonly startedAt: number | undefined
  readonly visibility: GameVisibility
  readonly status: GameStatus
  readonly subStatus: GameSubStatus | undefined
}

export interface GameDataPlayers {
  /** The player on this device. Undefined for a spectator, who is only watching. */
  readonly self: Player | undefined
  readonly all: Player[]
  readonly others: Player[]
  /** The player who created the game: only they can start it. */
  readonly owner: Player | undefined
  /** The players this player knows to be fascists: all of them once the game is over. */
  readonly fascists: Player[]
  /** The players this player knows to be liberals: all of them once the game is over. */
  readonly liberals: Player[]
  readonly alive: () => Player[]
  readonly eligibleForChancellor: () => Player[]
  readonly visibleRolePlayerIds: () => string[]
}

export interface GameDataPolicies {
  readonly board:
    | {
        readonly liberal: number
        readonly fascist: number
      }
    | undefined
  readonly drawPileCount: number
  readonly discardPileCount: number
}

export interface GameDataSession {
  readonly president: () => Player | undefined
  readonly presidentId: string | undefined
  readonly chancellor: () => Player | undefined
  readonly chancellorId: string | undefined
  /** The policies in front of this player, when they have any to choose from. */
  readonly hand: string[] | undefined
  /** How everyone voted, once the vote is over. */
  readonly votes:
    | {
        readonly [playerId: string]: boolean
      }
    | undefined
  /** The election's result, set by the server once every living player has voted. */
  readonly hasSucceeded?: boolean
  readonly beingInvestigatedPlayerId: string | undefined
  readonly enactedPolicy: Policy | undefined
  readonly executedPlayerId: string | undefined
  readonly isVetoRefused: boolean | undefined
}

export interface PendingTransition {
  /** Server time, in milliseconds, when the pause ends. */
  readonly at: number
  readonly kind: "finishSetup" | "beginLegislativeSession" | "frustratedPopulace" | "nextElection"
}

export type GameType = "fiveSix" | "sevenEight" | "nineTen"

export type Policy = "liberal" | "fascist"

export type PresidentialPower = "consumed" | "done"

export type GameVisibility = "public" | "private"

/** How long to wait before asking again for a view that is missing. */
const SYNC_RETRY_MS: number = 3000

/** A lobby closed while this phone was asleep: nobody knows who was in it. */
const EMPTY_LOBBY: StoredView = {
  ownerId: "",
  visibility: "private",
  status: "waiting",
  players: [],
}

function listen(
  getDatabase: () => Database,
  path: string,
  onData: (value: any) => void,
  onRefused: () => void,
): Unsubscribe {
  return onValue(
    dbRef(getDatabase(), path),
    (snapshot) => onData(snapshot.val()),
    (error) => {
      console.error(`Can't read ${path.split("/")[0]}:`, error)
      onRefused()
    },
  )
}

/**
 * Live data of the game whose code `gameCode` holds, or undefined when there is none.
 * Moving to another game drops the previous game's listeners.
 *
 * It comes from the player's own view of the game, which the server writes with every move and
 * which holds nothing they may not know (see "What players can read" in the API's README), and
 * from the players' presence, which each device writes itself.
 *
 * The server archives a game as soon as it ends. The data then comes from the archive, without a
 * moment in between: until the archived view is here, the last one stays. Its place in the archive
 * is remembered on the device, so that the page can be opened again.
 *
 * @param getDatabase - the Realtime Database, read lazily since it only exists in the browser.
 * @param gameCode - the code of the current game.
 */
export function gameDataStore(
  getDatabase: () => Database,
  gameCode: Readable<string | undefined>,
): Readable<GameData | undefined> {
  return derived<Readable<string | undefined>, GameData | undefined>(
    gameCode,
    ($gameCode, set) => {
      set(undefined)
      const userId: string | undefined = signedInUserId()
      if ($gameCode === undefined || userId === undefined) return

      let view: StoredView | undefined
      let connections: Connections | undefined
      let retry: ReturnType<typeof setTimeout> | undefined
      let stopArchived: Unsubscribe | undefined
      let stopped: boolean = false

      // Both are needed: without the presence, everyone would look offline for a moment
      function update() {
        if (view !== undefined && connections !== undefined && stopArchived === undefined) {
          set(gameDataFromView(view, connections, userId as string))
        }
      }

      // A game last saved by an older version of the server has no views until it's asked for them
      async function requestView(code: string) {
        const { error } = await ApiClient.syncView(code)
        if (stopped || view !== undefined || error === undefined) return
        if (error.status === 403 || error.status === 404) {
          // The game is gone, or this player isn't in it
          ApiClient.leaveGame()
        } else {
          retry = setTimeout(() => requestView(code), SYNC_RETRY_MS)
        }
      }

      /** The live view is gone: the game may be archived, or closed, or this player left it. */
      function lookInArchive(code: string, key: string | undefined) {
        function onMissing() {
          if (view !== undefined) ApiClient.leaveGame()
          else requestView(code)
        }
        if (key === undefined) {
          onMissing()
          return
        }
        stopArchived ??= listen(
          getDatabase,
          `archivedViews/${key}/${userId}`,
          (archived: StoredView | ClosedLobby | null) => {
            if (archived === null) {
              stopArchived?.()
              stopArchived = undefined
              onMissing()
            } else if (isClosedLobby(archived)) {
              set(gameDataFromView(view ?? EMPTY_LOBBY, undefined, userId, "closed"))
            } else {
              view = archived
              set(gameDataFromView(archived, undefined, userId, "archived"))
            }
          },
          () => signedInUserId() !== undefined && ApiClient.leaveGame(),
        )
      }

      const stopView: Unsubscribe = listen(
        getDatabase,
        `playerViews/${$gameCode}/${userId}`,
        (value: StoredView | null) => {
          if (value === null) {
            lookInArchive($gameCode, view?.key ?? readGameKey($gameCode))
            return
          }
          stopArchived?.()
          stopArchived = undefined
          view = value
          if (value.key !== undefined) rememberGameKey(value.key)
          update()
        },
        // Players can always read their own views, unless they just signed out
        () => signedInUserId() !== undefined && ApiClient.leaveGame(),
      )
      const stopConnections: Unsubscribe = listen(
        getDatabase,
        `ongoingGames/${$gameCode}/connected`,
        (value: Connections | null) => {
          // Nothing at all means that the game is gone. Its players didn't all lose their connection.
          if (value === null && view !== undefined) connections ??= {}
          else connections = value ?? {}
          update()
        },
        () => {
          connections ??= {}
          update()
        },
      )

      return () => {
        stopped = true
        clearTimeout(retry)
        stopView()
        stopArchived?.()
        stopConnections()
      }
    },
    undefined,
  )
}

/**
 * Live data of a public game, for someone who only watches it: undefined while it loads, and null
 * when there is nothing to watch, because the game is private, hasn't started or doesn't exist.
 * The server removes the spectators' view as soon as a game turns private.
 *
 * Watching never tells the players anything, nor the API. It only adds this account to the list of
 * those who watch, which nobody can read: the server gives them the game once it's archived.
 */
export function watchedGameStore(
  getDatabase: () => Database,
  gameCode: string,
): Readable<GameData | null | undefined> {
  return readable<GameData | null | undefined>(undefined, (set) => {
    const userId: string | undefined = signedInUserId()
    let key: string | undefined
    let stopArchived: Unsubscribe | undefined

    const stopView: Unsubscribe = listen(
      getDatabase,
      `spectatorViews/${gameCode}`,
      (view: StoredView | null) => {
        if (view !== null) {
          stopArchived?.()
          stopArchived = undefined
          // Once per game: another one may have the same code later
          if (view.key !== undefined && view.key !== key && userId !== undefined) {
            write(dbRef(getDatabase(), `watchers/${gameCode}/${userId}`), true).catch((error) =>
              console.debug("Not in the list of those who watch:", error),
            )
          }
          key = view.key
          set(gameDataFromView(view, undefined, undefined))
        } else if (key !== undefined && userId !== undefined) {
          stopArchived ??= listenToArchivedGame(getDatabase, key, undefined, set)
        } else {
          set(null)
        }
      },
      () => set(null),
    )
    return () => {
      stopView()
      stopArchived?.()
    }
  })
}

/**
 * An archived game, for someone who played or watched it: undefined while it loads, and null if
 * there is no such game, or not for them.
 */
export function archivedGameStore(
  getDatabase: () => Database,
  key: string,
): Readable<GameData | null | undefined> {
  return readable<GameData | null | undefined>(undefined, (set) =>
    listenToArchivedGame(getDatabase, key, signedInUserId(), set),
  )
}

/** @param playerId who the player on this device is in the game, or undefined to only watch it. */
function listenToArchivedGame(
  getDatabase: () => Database,
  key: string,
  playerId: string | undefined,
  set: (game: GameData | null) => void,
): Unsubscribe {
  return listen(
    getDatabase,
    `archivedViews/${key}/${signedInUserId()}`,
    (archived: StoredView | ClosedLobby | null) =>
      set(
        archived === null || isClosedLobby(archived)
          ? null
          : gameDataFromView(archived, undefined, playerId, "archived"),
      ),
    () => set(null),
  )
}
