import { gameBeingPlayed } from "$lib/account"
import * as ApiClient from "$lib/api_client"
import type { GameInfo, GameInfoApiResponse } from "$lib/api_client"
import { serverNow } from "$lib/clock"

/** Looks for a game that a change of the player's email or password could interrupt. */
export interface GameCheck {
  /** Asks the server. Without a game nor an error, the change can go on. */
  run(): Promise<{ game?: GameInfo; error?: string }>
  /** The player has decided: the next checks find nothing. */
  skip(): void
}

export function createGameCheck(): GameCheck {
  let hasFailed: boolean = false
  let isSkipped: boolean = false

  return {
    async run() {
      if (isSkipped) return {}
      const response: GameInfoApiResponse = await ApiClient.getGamesForSelf()
      if (response.success !== undefined) {
        return { game: gameBeingPlayed(response.success, serverNow()) }
      }
      // Only the player knows, then. They mustn't be blocked by a server that can't tell.
      if (hasFailed) return {}
      hasFailed = true
      return {
        error: "Couldn't check whether you're in a game. If you aren't, tap again to go on.",
      }
    },
    skip() {
      isSkipped = true
    },
  }
}
