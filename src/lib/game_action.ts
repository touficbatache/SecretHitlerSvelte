import { v4 as uuidV4 } from "uuid"

/** A game move, as the API's POST /action takes it. The server knows which player sends it. */
export type GameAction =
  | { type: "nominate"; chancellorId: string }
  | { type: "vote"; ja: boolean }
  | { type: "discard"; policy: string }
  | { type: "proposeVeto" }
  | { type: "answerVeto"; accept: boolean }
  /** Uses the current presidential power. Every power but the policy peek needs a target. */
  | { type: "usePower"; targetId?: string }
  /** Closes the policy peek or the investigation result. */
  | { type: "endPower" }

/**
 * Why the API refused a request (see the API's README), or NETWORK when no response came back.
 * Other codes may be added, so an unknown one is a plain string.
 */
export type ApiErrorCode =
  | "UNAUTHENTICATED"
  | "INVALID_REQUEST"
  | "GAME_NOT_FOUND"
  | "NOT_IN_GAME"
  | "NOT_OWNER"
  | "NOT_YOUR_TURN"
  | "WRONG_PHASE"
  | "PAUSED"
  | "GAME_BUSY"
  | "INELIGIBLE"
  | "INVALID_ACTION"
  | "ALREADY_IN_GAME"
  | "GAME_FULL"
  | "GAME_STARTED"
  | "NOT_ENOUGH_PLAYERS"
  | "EMAIL_REQUIRED"
  | "OTHER_ACCOUNT_UNPROVEN"
  | "RECENT_SIGN_IN_REQUIRED"
  | "PHONE_REQUIRED"
  | "UNFINISHED_GAME"
  | "SHARED_GAME"
  | "INTERNAL"
  | "NETWORK"

export interface ApiError {
  code: ApiErrorCode | string
  /** The HTTP status, or 0 for a network error. */
  status: number
  message: string
}

export type ActionResult =
  | {
      ok: true
      /** The response: `policies` for a policy peek, `membership` for an investigation. */
      data: { [key: string]: string }
    }
  | { ok: false; error: ApiError }

/** Reads an error response: `{ error: { code, message } }`. */
export async function readApiError(res: Response): Promise<ApiError> {
  const text: string = await res.text()
  try {
    const { code, message } = JSON.parse(text).error
    if (typeof code === "string") {
      return { code, status: res.status, message: typeof message === "string" ? message : code }
    }
  } catch {
    // Not one of the API's errors, like a proxy's error page
  }
  // Players are shown the message, so a page of HTML only goes to the console
  console.error(`Unexpected answer, ${res.status}: ${text}`)
  return {
    code: res.status >= 500 ? "INTERNAL" : "INVALID_REQUEST",
    status: res.status,
    message: "Something went wrong. Try again later.",
  }
}

/**
 * Errors worth sending the same move again for: it may not have reached the game, and its
 * actionId keeps a move that did from being played twice. Any other error is the game or the
 * API refusing the move, which sending it again can't change.
 */
const RETRYABLE_CODES: ReadonlySet<string> = new Set(["NETWORK", "GAME_BUSY", "INTERNAL"])
/** The statuses of an overloaded or restarting server, whatever their body says. */
const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504])

function isRetryable(error: ApiError): boolean {
  return RETRYABLE_CODES.has(error.code) || RETRYABLE_STATUSES.has(error.status)
}

/** Each retry waits its delay, 30% shorter or longer: players who failed together spread out. */
const JITTER: number = 0.3

export interface SendOptions {
  /**
   * The move's id, when it must not be a new one: sending a move that failed again with the id
   * it had, or a presidential power (see powerActionId).
   */
  actionId?: string
  /** How long to wait before each retry. One retry per entry. */
  retryDelays?: number[]
  /** Called before each retry: the move is taking longer than usual. */
  onRetry?: () => void
  newActionId?: () => string
  wait?: (ms: number) => Promise<void>
  random?: () => number
}

/**
 * Sends a move with a new actionId, and sends it again with the same id if it may not have
 * reached the game: the API then answers a retry of a move that succeeded with its first
 * response, so a move is never played twice.
 *
 * Never throws: a move that can't be sent is a NETWORK error.
 *
 * @param post sends a request body to POST /action
 */
export async function sendGameAction(
  post: (body: string) => Promise<Response>,
  code: string,
  action: GameAction,
  {
    retryDelays = [500, 1500, 4000, 8000],
    newActionId = uuidV4,
    actionId = newActionId(),
    onRetry,
    wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
    random = Math.random,
  }: SendOptions = {},
): Promise<ActionResult> {
  const body: string = JSON.stringify({ code, actionId, action })

  let result: ActionResult = await attempt(post, body)
  for (const delay of retryDelays) {
    if (result.ok || !isRetryable(result.error)) break
    onRetry?.()
    await wait(Math.round(delay * (1 + JITTER * (2 * random() - 1))))
    result = await attempt(post, body)
  }
  if (!result.ok) {
    console.error(`${action.type} failed: ${result.error.code} (${result.error.message})`)
  }
  return result
}

async function attempt(
  post: (body: string) => Promise<Response>,
  body: string,
): Promise<ActionResult> {
  try {
    const res: Response = await post(body)
    if (!res.ok) return { ok: false, error: await readApiError(res) }
    return { ok: true, data: await res.json() }
  } catch (err) {
    // No answer, or one cut short
    return { ok: false, error: { code: "NETWORK", status: 0, message: String(err) } }
  }
}

/**
 * The id of the current presidential power's move. Unlike other moves it isn't random: what a
 * policy peek or an investigation reveals only exists in the API's answer, and the API repeats
 * that answer to the same id. So asking again gets the result back, even after a reload.
 *
 * @param gameStartedAt tells this game from an earlier one with the same code
 * @param enactedPolicyCount changes once per enacted policy, so it identifies the power
 */
export function powerActionId(
  gameStartedAt: number | undefined,
  enactedPolicyCount: number,
  targetId: string = "",
): string {
  // The API takes up to 64 letters, digits, "_" and "-"
  return `power-${gameStartedAt ?? 0}-${enactedPolicyCount}-${targetId}`
    .replace(/[^A-Za-z0-9_-]/g, "_")
    .slice(0, 64)
}

export interface MoveFailure {
  /** What to tell the player. */
  message: string
  /** Whether sending the same move again can work. */
  canRetry: boolean
}

/** Why a move failed, in the player's words. */
export function describeFailure(error: ApiError): MoveFailure {
  switch (error.code) {
    // The rules refused the move
    case "WRONG_PHASE":
      return { message: "The game has moved on.", canRetry: false }
    case "NOT_YOUR_TURN":
      return { message: "It's not your turn.", canRetry: false }
    case "PAUSED":
      return { message: "The game is paused for a moment. Try again shortly.", canRetry: true }
    case "INELIGIBLE":
      return { message: "This player can't be chosen.", canRetry: false }
    case "INVALID_ACTION":
      return { message: "This move isn't possible.", canRetry: false }
    case "NOT_IN_GAME":
    case "GAME_NOT_FOUND":
      return { message: "You're no longer in this game.", canRetry: false }
    // The move may not have reached the game
    case "UNAUTHENTICATED":
      return { message: "Your login has expired. Try again, or reload the page.", canRetry: true }
    case "GAME_BUSY":
      return { message: "The game is busy. Your move wasn't played.", canRetry: true }
    case "NETWORK":
      return { message: "Couldn't reach the game. Check your connection.", canRetry: true }
    default:
      return { message: "Something went wrong. Your move wasn't played.", canRetry: true }
  }
}
