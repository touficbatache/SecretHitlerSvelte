import { type Readable, type Writable, writable } from "svelte/store"

import * as ApiClient from "$lib/api_client"
import type { GameInfoApiResponse } from "$lib/api_client"
import { type Wins, winsIn } from "$lib/wins"

export interface PlayerWins {
  /** Undefined while they load, and when they couldn't be loaded: a wrong number is never shown. */
  wins?: Wins
  isLoading: boolean
  /** Whether their list has any game, finished or not. */
  hasGames?: boolean
}

const store: Writable<PlayerWins> = writable({ isLoading: false })

/** The wins of the player signed in, once loadWins has run. */
export const playerWins: Readable<PlayerWins> = store

let lastLoad: number = 0

/** Counts the wins of the player signed in, from their list of games. */
export async function loadWins(): Promise<void> {
  const load: number = ++lastLoad
  store.set({ isLoading: true })
  let wins: Wins | undefined
  let hasGames: boolean = false
  try {
    const { success }: GameInfoApiResponse = await ApiClient.getGamesForSelf()
    wins = success && winsIn(success)
    hasGames = (success?.length ?? 0) > 0
  } catch (error) {
    console.error("Couldn't load the player's wins:", error)
  }
  // Another player may have signed in, or a game ended, in the meantime
  if (load === lastLoad) store.set({ wins, isLoading: false, hasGames })
}
