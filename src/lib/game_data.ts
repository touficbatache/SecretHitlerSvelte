import {
  type Database,
  type DatabaseReference,
  onValue,
  ref as dbRef,
  type Unsubscribe,
} from "firebase/database"
import { derived, type Readable, readable } from "svelte/store"

import * as ApiClient from "$lib/api_client"
import { signedInUserId } from "$lib/firebase"
import type { GameStatus, GameSubStatus } from "$lib/phase"
import type { Player } from "$lib/player"
import { type Connections, gameDataFromView, type StoredView } from "$lib/player_view"

export interface GameData {
  readonly connected: {
    [playerId: string]: boolean
  }
  readonly currentSession: GameDataSession | undefined
  readonly electionTracker: number
  /** Undefined until the game starts, like the settings and the sub-status. */
  readonly gameType: GameType | undefined
  readonly isOwner: boolean
  /**
   * The lobby that follows this finished game, once a player has asked for one. It may have been
   * closed since: only use it to say that there is one (see playAgain in api_client.ts).
   */
  readonly nextGameCode: string | undefined
  /** The pause the game is in, and when (server time) it moves on. See clock.ts. */
  readonly pendingTransition: PendingTransition | undefined
  /** The pictures dealt in this game, in an order that says nothing about who has which. */
  readonly pictures: string[]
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

/**
 * Live data of the game whose code `gameCode` holds, or undefined when there is none.
 * Moving to another game drops the previous game's listeners.
 *
 * It comes from the player's own view of the game, which the server writes with every move and
 * which holds nothing they may not know (see "What players can read" in the API's README), and
 * from the players' presence, which each device writes itself.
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

      let view: any
      let connections: Connections | undefined
      let retry: ReturnType<typeof setTimeout> | undefined
      let stopped: boolean = false

      // Both are needed: without the presence, everyone would look offline for a moment
      function update() {
        if (view !== undefined && connections !== undefined) {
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

      function listen(path: string, onData: (value: any) => void, onRefused: () => void) {
        const dataRef: DatabaseReference = dbRef(getDatabase(), path)
        return onValue(
          dataRef,
          (snapshot) => onData(snapshot.val()),
          (error) => {
            console.error(`Can't read ${path.split("/")[0]}:`, error)
            onRefused()
          },
        )
      }

      const stopView: Unsubscribe = listen(
        `playerViews/${$gameCode}/${userId}`,
        (value) => {
          if (value !== null) {
            view = value
            update()
          } else if (view !== undefined) {
            // The game was closed, or this player left it
            ApiClient.leaveGame()
          } else {
            requestView($gameCode)
          }
        },
        // Players can always read their own views, unless they just signed out
        () => signedInUserId() !== undefined && ApiClient.leaveGame(),
      )
      const stopConnections: Unsubscribe = listen(
        `ongoingGames/${$gameCode}/connected`,
        (value) => {
          connections = value ?? {}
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
 * It only reads that view: watching never tells the players or the API anything.
 */
export function watchedGameStore(
  getDatabase: () => Database,
  gameCode: string,
): Readable<GameData | null | undefined> {
  return readable<GameData | null | undefined>(undefined, (set) =>
    onValue(
      dbRef(getDatabase(), `spectatorViews/${gameCode}`),
      (snapshot) => {
        const view: StoredView | null = snapshot.val()
        set(view && gameDataFromView(view, undefined, undefined))
      },
      (error) => {
        console.error("Can't read spectatorViews:", error)
        set(null)
      },
    ),
  )
}
