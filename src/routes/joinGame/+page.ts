import { redirect } from "@sveltejs/kit"

import type { PageLoad } from "./$types"

import * as ApiClient from "$lib/api_client"
import { type GameInfo, type GameInfoApiResponse } from "$lib/api_client"
import { loginPath } from "$lib/join_link"

interface JoinGameResponse {
  joinableGames: GameInfo[]
  watchableGames: GameInfo[]
  /** The public games couldn't be loaded. Joining with a code still works. */
  loadFailed: boolean
}

async function getActivePublicGames(apiURL: string): Promise<JoinGameResponse> {
  const response: GameInfoApiResponse = await ApiClient.getActivePublicGames(apiURL)

  const joinableGames: GameInfo[] = []
  const watchableGames: GameInfo[] = []

  for (const gameInfo of response.success ?? []) {
    if (gameInfo.status === "waiting") {
      // A full game isn't listed until it starts: there is nothing to join or to watch yet
      if (gameInfo.playerCount < 10) {
        joinableGames.push(gameInfo)
      }
    } else {
      watchableGames.push(gameInfo)
    }
  }

  return {
    // Not toReversed(): browsers from before 2023 don't have it, and the page would stay blank
    joinableGames: joinableGames.reverse(), // Show oldest games first (people have been waiting for more time 🤷🏻‍♂️)
    watchableGames,
    loadFailed: response.error !== undefined,
  }
}

export const load: PageLoad = async ({ parent }) => {
  const { apiURL, user } = await parent()

  if (!user) {
    redirect(302, loginPath("/joinGame"))
  }

  // Never rejects: the page shows nothing at all while this is pending or if it fails, and the
  // form to join with a code must stay usable
  const response: Promise<JoinGameResponse> = getActivePublicGames(apiURL).catch((error) => {
    console.error(error)
    return { joinableGames: [], watchableGames: [], loadFailed: true }
  })

  return {
    response,
  }
}
