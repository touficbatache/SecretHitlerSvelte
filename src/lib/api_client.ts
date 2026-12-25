import { browser } from "$app/environment"
import { invalidateAll } from "$app/navigation"
import { authorizedPost } from "$lib/api_request"
import { idToken } from "$lib/firebase"
import {
  type ActionResult,
  type ApiError,
  type GameAction,
  readApiError,
  sendGameAction,
  type SendOptions,
} from "$lib/game_action"
import type { GameVisibility } from "$lib/game_data"
import { writeGameCode } from "$lib/local_session"
import type { GameStatus, GameSubStatus } from "$lib/phase"

export interface CodeResponse {
  code: string
}

export interface ApiResponse {
  success: any | undefined
  error: ApiError | undefined
}

export interface GameplayApiResponse extends ApiResponse {
  success: { [key: string]: string } | undefined
}

export interface GameInfoApiResponse extends ApiResponse {
  success: GameInfo[] | undefined
}

export interface GameInfo {
  code: string
  createdAt: number
  playerCount: number
  /** Missing until the game starts. */
  startedAt?: number
  visibility: GameVisibility
  status: GameStatus
  /** Missing until the first election. */
  subStatus?: GameSubStatus
  /**
   * The game was put away and its code freed, so the code may now be another group's game: don't
   * offer to rejoin it. Missing from an API that doesn't archive games.
   */
  archived?: boolean
}

/**
 * Where the API is. The player's ID token isn't kept here: every request asks Firebase for the
 * current one (see callApi), so a token that expired during a long game is never sent.
 */
let apiURL: string | undefined

export function init(url: string) {
  if (!browser) {
    throw new Error("ApiClient.init() is browser-only.")
  }
  apiURL = url
}

/**
 * @param baseURL where the API is, for the page loads that run before init()
 * @throws if no answer arrives: no network, a timeout, or a login that can't be renewed
 */
async function callApi(endpoint: string, body?: string, baseURL: string | undefined = apiURL) {
  if (baseURL === undefined) {
    throw new Error(`API call to ${endpoint} before init(): pass the API's URL.`)
  }

  return await authorizedPost(new URL(endpoint, baseURL).toString(), body, { getToken: idToken })
}

/**
 * Calls an endpoint and reads its answer. Never throws: no answer is a NETWORK error, so a caller
 * that shows a spinner or disables a button always gets to undo it.
 */
async function request(endpoint: string, body?: string, baseURL?: string): Promise<ApiResponse> {
  try {
    const res: Response = await callApi(endpoint, body, baseURL)
    if (!res.ok) {
      return { success: undefined, error: await readApiError(res) }
    }
    return { success: await res.json(), error: undefined }
  } catch (err) {
    console.error(`No answer from ${endpoint}: ${err}`)
    return {
      success: undefined,
      error: {
        code: "NETWORK",
        status: 0,
        message: "Couldn't reach the server. Check your connection and try again.",
      },
    }
  }
}

/** Logs the API's refusal. A request with no answer was logged by request(), with its cause. */
function logged<T extends ApiResponse>(response: T): T {
  if (response.error !== undefined && response.error.code !== "NETWORK") {
    const { status, code, message } = response.error
    console.error(`Error ${status} ${code}: ${message}`)
  }
  return response
}

/** Remembers the player's current game ("" for none), and reloads the app's data. */
async function setGameCode(code: string) {
  writeGameCode(code)

  await invalidateAll()
}

export async function newGame(): Promise<GameplayApiResponse> {
  const response: GameplayApiResponse = logged(await request("newGame"))
  if (response.success !== undefined) {
    await setGameCode(response.success.code)
  }
  return response
}

export async function setGameVisibility(
  code: string,
  visibility: NonNullable<GameVisibility>,
): Promise<GameplayApiResponse> {
  return logged(await request("setGameVisibility", JSON.stringify({ code, visibility })))
}

export async function joinGame(code: string): Promise<GameplayApiResponse> {
  const response: GameplayApiResponse = await request("joinGame", JSON.stringify({ code }))

  if (response.error?.code === "ALREADY_IN_GAME") {
    await setGameCode(code)
    return { success: { code }, error: undefined }
  }
  if (response.success !== undefined) {
    // TODO: handle error if response.success.code !== code
    await setGameCode(response.success.code)
  }
  return logged(response)
}

/**
 * Joins the lobby that follows a finished game. The first player to ask creates it, and the others
 * get the same one. The game's nextGameCode isn't joined directly: that lobby may have been closed,
 * and only the server can tell and make another.
 */
export async function playAgain(finishedCode: string): Promise<GameplayApiResponse> {
  const response: GameplayApiResponse = logged(
    await request("playAgain", JSON.stringify({ code: finishedCode })),
  )
  if (response.success === undefined) return response
  // The player who created the lobby is already in it: joinGame takes that as a success
  return joinGame(response.success.code)
}

export async function unJoinGame(code: string): Promise<GameplayApiResponse> {
  const response: GameplayApiResponse = logged(
    await request("unJoinGame", JSON.stringify({ code })),
  )
  if (response.error === undefined) {
    await setGameCode("")
  }
  return response
}

export async function startGame(
  code: string,
  hidePicsGameInfo: boolean,
  skipLongIntro: boolean,
): Promise<GameplayApiResponse> {
  return logged(
    await request("startGame", JSON.stringify({ code, hidePicsGameInfo, skipLongIntro })),
  )
}

/**
 * Plays a move in the game (see game_action.ts). Retries are safe: a move is never played twice.
 * Never throws: a move that couldn't be sent is a NETWORK error.
 */
export function sendAction(
  code: string,
  action: GameAction,
  options: Pick<SendOptions, "actionId" | "onRetry"> = {},
): Promise<ActionResult> {
  return sendGameAction((body: string) => callApi("action", body), code, action, options)
}

/**
 * Asks the server to move the game on once a pause between phases is over (see
 * GameData.pendingTransition).
 *
 * @returns when the pause ends, if it's still on (this device's clock was early), or undefined.
 * @throws if the request failed in a way worth retrying.
 */
export async function advance(code: string): Promise<number | undefined> {
  const res: Response = await callApi("advance", JSON.stringify({ code }))

  if (res.ok) {
    return ((await res.json()) as { pendingTransitionAt?: number }).pendingTransitionAt
  }
  if (res.status >= 500 || res.status === 409) {
    throw new Error(`advance failed with ${res.status}`)
  }
  // The game is gone, or this player isn't in it: nothing to retry
  return undefined
}

/** Asks the server to write the players' views of a game again, when this player's is missing. */
export async function syncView(code: string): Promise<GameplayApiResponse> {
  return logged(await request("syncView", JSON.stringify({ code })))
}

export async function leaveGame(): Promise<void> {
  await setGameCode("")

  await invalidateAll()
}

/**
 * Finishes a merge of two accounts that stopped before this account had the other one's email.
 * Called after every email added, as the app can't know. Changes nothing without such a merge.
 *
 * @returns whether the account's email is verified. False too when the server didn't answer: the
 * player then verifies it with a link, like any other.
 */
export async function finishMerge(): Promise<boolean> {
  const response: ApiResponse = logged(await request("finishMerge", "{}"))
  return response.success?.emailVerified === true
}

/** @param baseURL where the API is: this is called by a page load, which may run before init() */
export async function getGamesForSelf(baseURL?: string): Promise<GameInfoApiResponse> {
  return logged(await request("getGamesForSelf", undefined, baseURL))
}

/** @param baseURL where the API is: this is called by a page load, which may run before init() */
export async function getActivePublicGames(baseURL?: string): Promise<GameInfoApiResponse> {
  return logged(await request("getActivePublicGames", undefined, baseURL))
}
