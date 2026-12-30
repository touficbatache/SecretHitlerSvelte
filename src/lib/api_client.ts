import { browser } from "$app/environment"
import { goto, invalidateAll } from "$app/navigation"
import { authorizedPost } from "$lib/api_request"
import { codeOfKey } from "$lib/archive"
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
import { readGameKey, rememberGameKey, writeGameCode } from "$lib/local_session"
import type { GameStatus, GameSubStatus } from "$lib/phase"
import { isGameRoute } from "$lib/routing"
import type { PlayerRecord, Stats } from "$lib/stats"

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
   * The game was put away and its code freed, so the code may now be another group's game: it opens
   * from the archive (see archive.ts). Missing from an API that doesn't archive games.
   */
  archived?: boolean
  /**
   * The team this player was in, once the game is over. "unknown" if the game doesn't say. Missing
   * when the server couldn't look it up.
   */
  team?: "liberal" | "fascist" | "unknown"
}

/** The games of one of two accounts to merge. */
export interface AccountGames {
  games: number
  /** Those that stop the merge. */
  unfinishedGames: number
}

/** What merging two accounts would do. "This" account is the signed-in one. */
export interface MergePreview {
  /** With a shared game, the player can only choose which account to keep. */
  outcome: "merge" | "sharedGame" | "unfinishedGame"
  sharedGames: number
  thisAccount: AccountGames
  otherAccount: AccountGames
  /** With an unfinished game: when it won't stop the merge any more, if nobody plays it. */
  availableAt?: number
}

export interface MergePreviewApiResponse extends ApiResponse {
  success: MergePreview | undefined
}

export interface StatsApiResponse extends ApiResponse {
  success: Stats | undefined
}

export interface PlayerRecordApiResponse extends ApiResponse {
  success: { record: PlayerRecord } | undefined
}

/** Both accounts put together, or only one of them: the other one is then deleted. */
export type AccountsToKeep = "both" | "this" | "other"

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
async function callApi(
  endpoint: string,
  body?: string,
  baseURL: string | undefined = apiURL,
  getToken: typeof idToken = idToken,
) {
  if (baseURL === undefined) {
    throw new Error(`API call to ${endpoint} before init(): pass the API's URL.`)
  }

  return await authorizedPost(new URL(endpoint, baseURL).toString(), body, { getToken })
}

/**
 * Calls an endpoint and reads its answer. Never throws: no answer is a NETWORK error, so a caller
 * that shows a spinner or disables a button always gets to undo it.
 */
async function request(
  endpoint: string,
  body?: string,
  baseURL?: string,
  getToken?: typeof idToken,
): Promise<ApiResponse> {
  try {
    const res: Response = await callApi(endpoint, body, baseURL, getToken)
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

/**
 * Remembers the player's current game ("" for none), and reloads the app's data.
 *
 * @param key where the game is archived, if it is.
 */
async function setGameCode(code: string, key?: string) {
  writeGameCode(code)
  if (key !== undefined) rememberGameKey(key)

  await invalidateAll()
}

/** Forgets the player's current game, which is over, and opens another page. */
export async function leaveGameFor(path: string): Promise<void> {
  writeGameCode("")

  // In one go: on a game's page, a player without a game is sent home
  await goto(path, { invalidateAll: true, replaceState: true })
}

/** Makes an archived game the player's current one again, to go on to the next one from there. */
export async function returnToGame(key: string): Promise<void> {
  await setGameCode(codeOfKey(key) ?? "", key)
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
 *
 * @param key where the finished game is archived: its code may be another game's by now.
 */
export async function playAgain(
  finishedCode: string,
  key: string | undefined = readGameKey(finishedCode),
): Promise<GameplayApiResponse> {
  const response: GameplayApiResponse = logged(
    await request("playAgain", JSON.stringify({ code: finishedCode, id: key })),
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
    await leaveGame()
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
  // Otherwise the game's page would be empty for a moment, before the home page
  if (isGameRoute(window.location.pathname)) await leaveGameFor("/")
  else await setGameCode("")
}

/** @param otherToken an ID token of the other account, from a sign-in of the last few minutes */
export async function previewMerge(otherToken: string): Promise<MergePreviewApiResponse> {
  return logged(await request("previewMerge", JSON.stringify({ otherToken })))
}

/**
 * Merges the other account into the signed-in one, or deletes one of them. If it fails, sending the
 * same request again finishes it.
 *
 * @param mayBeDeleted whether an earlier try may have deleted the signed-in account. Asking
 * Firebase to renew its login would then sign the player out, so a refusal comes back as it is.
 */
export async function mergeAccounts(
  otherToken: string,
  keep: AccountsToKeep,
  mayBeDeleted: boolean,
): Promise<ApiResponse> {
  const getToken: typeof idToken = async (forceRefresh) =>
    mayBeDeleted && forceRefresh ? undefined : idToken(forceRefresh)
  return logged(
    await request("mergeAccounts", JSON.stringify({ otherToken, keep }), undefined, getToken),
  )
}

/**
 * Finishes a merge of two accounts that stopped before this account had the other one's email, or
 * before that email was marked as verified. Changes nothing without such a merge, which the app
 * can't always know about.
 *
 * @returns whether the account's email is verified, or undefined if the server couldn't tell.
 */
export async function finishMerge(): Promise<boolean | undefined> {
  const response: ApiResponse = logged(await request("finishMerge", "{}"))
  return response.success?.emailVerified
}

/** Gives the account the email of the one merged into it. To call through add_email.ts. */
export async function addMergedEmail(email: string, password: string): Promise<ApiResponse> {
  return logged(await request("finishMerge", JSON.stringify({ email, password })))
}

/** Takes the email off the account of this token. To call through remove_email.ts. */
export async function removeEmail(getToken: typeof idToken): Promise<ApiResponse> {
  return logged(await request("removeEmail", "{}", undefined, getToken))
}

/** @param baseURL where the API is: this is called by a page load, which may run before init() */
export async function getGamesForSelf(baseURL?: string): Promise<GameInfoApiResponse> {
  return logged(await request("getGamesForSelf", undefined, baseURL))
}

/** @param baseURL where the API is: this is called by a page load, which may run before init() */
export async function getActivePublicGames(baseURL?: string): Promise<GameInfoApiResponse> {
  return logged(await request("getActivePublicGames", undefined, baseURL))
}

/** The statistics of the player signed in, and their games with everyone they finished one with. */
export async function getStats(): Promise<StatsApiResponse> {
  return logged(await request("getStats", "{}"))
}

/** The record of another player, whom the one signed in must have finished a game with. */
export async function getPlayerStats(playerId: string): Promise<PlayerRecordApiResponse> {
  return logged(await request("getPlayerStats", JSON.stringify({ playerId })))
}
