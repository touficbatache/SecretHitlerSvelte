import http, { type IncomingMessage, type Server, type ServerResponse } from "node:http"

import type { PlayerRecord, Score, Stats } from "../../src/lib/stats"

import { type Account, accountOf, accountWithEmail, deleteAccount, updateUser } from "./helpers"

/**
 * Stands in for the game API (SecretHitlerFirebase) during the end-to-end tests: the tests write
 * game states straight into the database emulator, so the API only has to answer. Its endpoints
 * are under /api/, like the deployed function's. Merging two accounts really deletes one of them.
 *
 * Its errors have the real API's shape, `{ error: { code, message } }`, so pass the status that
 * goes with a code (see "Error responses" in the API's README).
 *
 * Control endpoints, for the tests:
 *   GET  /__calls  the endpoints called since the last reset
 *   POST /__reset  forget the calls, the failures and the games
 *   POST /__fail   body {"endpoint": "...", "status": 500, "code"?: "...", "times"?: 2,
 *                  "delayMs"?: 500}: make an endpoint fail, every time or only the next `times`
 *                  calls, answering after `delayMs`
 *   POST /__games  body [...]: the games getGamesForSelf returns
 *   POST /__publicGames  body [...]: the games getActivePublicGames returns
 *   POST /__stats  body {"stats"?: {...}, "records"?: {"<player's id>": {...}}}: what getStats
 *                  returns, and getPlayerStats, which refuses any other player
 *   POST /__mergePreview  body {...}: what previewMerge returns. Its outcome comes from the games,
 *                         and mergeAccounts follows it.
 */

interface Call {
  endpoint: string
  body: Record<string, unknown>
  /** The user id in the request's ID token. */
  uid: string | undefined
  /** When the call arrived. */
  receivedAt: number
}

/** Where the game's endpoints live: /api/newGame, /api/action... */
const API_PATH: string = "api"

/** The code of the game that newGame "creates". The game itself is up to the test. */
export const NEW_GAME_CODE: string = "700050"

/** The code of the lobby that playAgain answers with. That game too is up to the test. */
export const NEXT_GAME_CODE: string = "700060"

const uidOf: (req: IncomingMessage) => string | undefined = (req) =>
  uidOfToken((req.headers.authorization ?? "").replace("Bearer ", ""))

function uidOfToken(token: string): string | undefined {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).user_id
  } catch {
    return undefined
  }
}

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
}

function readBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve) => {
    let body: string = ""
    req.on("data", (chunk: Buffer) => (body += chunk))
    req.on("end", () => resolve(body ? JSON.parse(body) : {}))
  })
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json", ...CORS })
  res.end(JSON.stringify(body))
}

/** An account merged into another one, by the id of the latter. */
interface MergeRecord {
  from: string
  keep: unknown
  email?: string
  emailVerified?: boolean
}

interface AccountGames {
  games: number
  unfinishedGames: number
}

/** The games of the two accounts, as a test sets them. */
export interface MergeGames {
  sharedGames: number
  thisAccount: AccountGames
  otherAccount: AccountGames
  availableAt?: number
}

const NONE: Score = { won: 0, lost: 0 }
const NO_STATS: Stats = {
  record: {
    liberal: NONE,
    fascist: NONE,
    hitler: NONE,
    streak: 0,
    bestStreak: 0,
    electedAsHitler: 0,
    executedHitler: 0,
    timesExecuted: 0,
  },
  players: [],
}

/** As the real API does. */
const REMOVED_EMAIL: Record<string, unknown> = {
  deleteAttribute: ["EMAIL"],
  deleteProvider: ["password"],
  emailVerified: false,
}

const NO_GAMES: MergeGames = {
  sharedGames: 0,
  thisAccount: { games: 0, unfinishedGames: 0 },
  otherAccount: { games: 0, unfinishedGames: 0 },
}

/** As the real API does: an account without games can be merged during a game of this one. */
function outcomeOf({ sharedGames, thisAccount, otherAccount }: MergeGames): string {
  const unfinishedGames: number = thisAccount.unfinishedGames + otherAccount.unfinishedGames
  if (otherAccount.games > 0 && unfinishedGames > 0) return "unfinishedGame"
  return sharedGames > 0 ? "sharedGame" : "merge"
}

interface Failure {
  status: number
  code?: string
  /** How many more calls fail. Undefined: all of them. */
  times?: number
  delayMs?: number
}

/** Starts the fake API. Resolves to a function that stops it. */
export function startFakeApi(port: number): Promise<() => Promise<void>> {
  let calls: Call[] = []
  let failures: Record<string, Failure> = {}
  let games: unknown[] = []
  let publicGames: unknown[] = []
  let stats: Stats = NO_STATS
  let records: Record<string, PlayerRecord> = {}
  let mergeGames: MergeGames = NO_GAMES
  const mergeRecords: Map<string, MergeRecord> = new Map()

  /** The same choices as the real API's (account-merge.ts), without the games. */
  async function mergeAccounts(uid: string, otherToken: string, keep: unknown) {
    const otherUid: string = uidOfToken(otherToken) ?? ""
    if ((await accountOf(uid)) === undefined) return { status: 401, code: "UNAUTHENTICATED" }
    const other: Account | undefined = await accountOf(otherUid)
    if (other === undefined) {
      const record: MergeRecord | undefined = mergeRecords.get(uid)
      return record?.from === otherUid && record.keep === keep
        ? undefined
        : { status: 403, code: "OTHER_ACCOUNT_UNPROVEN" }
    }
    if (outcomeOf(mergeGames) === "unfinishedGame") return { status: 409, code: "UNFINISHED_GAME" }
    if (keep !== "other") {
      const { email, emailVerified } = other
      mergeRecords.set(uid, { from: otherUid, keep, email, emailVerified })
    }
    await deleteAccount(keep === "other" ? uid : otherUid)
    return undefined
  }

  /** Adds the email of the merged account. Answers whether the account's email is verified. */
  async function finishMerge(
    uid: string,
    { email, password }: Record<string, unknown>,
  ): Promise<boolean> {
    const record: MergeRecord | undefined = mergeRecords.get(uid)
    const account: Account | undefined = await accountOf(uid)
    if (email !== undefined && account?.emailVerified !== true) {
      if (!record?.emailVerified || record.email !== String(email).toLowerCase()) return false
      if ((await accountWithEmail(record.email)) !== undefined) return false
      mergeRecords.delete(uid)
      await updateUser({ uid, phoneNumber: "" }, { email, password, emailVerified: true })
      return true
    }
    if (record?.emailVerified && record.email === account?.email) {
      mergeRecords.delete(uid)
      await updateUser({ uid, phoneNumber: "" }, { emailVerified: true })
      return true
    }
    return account?.emailVerified === true
  }

  const server: Server = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const path: string = new URL(req.url ?? "/", "http://localhost").pathname.replace(
      /^\/|\/$/g,
      "",
    )
    if (req.method === "OPTIONS") return send(res, 204, {})

    switch (path) {
      case "__calls":
        return send(res, 200, calls)
      case "__reset":
        calls = []
        failures = {}
        games = []
        publicGames = []
        stats = NO_STATS
        records = {}
        mergeGames = NO_GAMES
        return send(res, 200, {})
      case "__fail": {
        const { endpoint: failing, ...failure } = await readBody(req)
        failures[failing] = failure
        return send(res, 200, {})
      }
      case "__games":
        games = await readBody(req)
        return send(res, 200, {})
      case "__publicGames":
        publicGames = await readBody(req)
        return send(res, 200, {})
      case "__stats":
        ;({ stats = NO_STATS, records = {} } = await readBody(req))
        return send(res, 200, {})
      case "__mergePreview":
        mergeGames = { ...NO_GAMES, ...(await readBody(req)) }
        return send(res, 200, {})
    }

    // Like the deployed API, a function named "api": a call outside /api/ doesn't reach the game
    if (!path.startsWith(`${API_PATH}/`)) {
      return send(res, 404, { error: { code: "NOT_FOUND", message: "Not the game API" } })
    }
    const endpoint: string = path.slice(API_PATH.length + 1)

    const receivedAt: number = Date.now()
    const body: Record<string, unknown> = await readBody(req)
    calls.push({ endpoint, body, uid: uidOf(req), receivedAt })

    const failure: Failure | undefined = failures[endpoint]
    if (failure !== undefined) {
      if (failure.times !== undefined && --failure.times === 0) delete failures[endpoint]
      if (failure.delayMs !== undefined) {
        await new Promise((resolve) => setTimeout(resolve, failure.delayMs))
      }
      return send(res, failure.status, {
        error: {
          code: failure.code ?? (failure.status >= 500 ? "INTERNAL" : "INVALID_REQUEST"),
          message: "Failure requested by the test",
        },
      })
    }

    switch (endpoint) {
      case "getGamesForSelf":
        return send(res, 200, games)
      case "getActivePublicGames":
        return send(res, 200, publicGames)
      case "getStats":
        return send(res, 200, stats)
      case "getPlayerStats": {
        const record: PlayerRecord | undefined = records[body.playerId as string]
        if (record !== undefined) return send(res, 200, { record })
        return send(res, 403, { error: { code: "NOT_IN_GAME", message: "Never played together" } })
      }
      case "newGame":
        return send(res, 200, { code: NEW_GAME_CODE })
      case "playAgain":
        return send(res, 200, { code: NEXT_GAME_CODE })
      case "previewMerge":
        return send(res, 200, { ...mergeGames, outcome: outcomeOf(mergeGames) })
      case "mergeAccounts": {
        const refusal: { status: number; code: string } | undefined = await mergeAccounts(
          uidOf(req) ?? "",
          body.otherToken as string,
          body.keep,
        )
        if (refusal === undefined) return send(res, 200, {})
        return send(res, refusal.status, { error: { code: refusal.code, message: "Refused" } })
      }
      case "finishMerge":
        return send(res, 200, { emailVerified: await finishMerge(uidOf(req) ?? "", body) })
      case "removeEmail": {
        const uid: string = uidOf(req) ?? ""
        const account: Account | undefined = await accountOf(uid)
        const hasGoogle: boolean | undefined = account?.providerUserInfo?.some(
          ({ providerId }) => providerId === "google.com",
        )
        if (hasGoogle) return send(res, 200, { removed: false })
        await updateUser({ uid, phoneNumber: "" }, REMOVED_EMAIL)
        return send(res, 200, { removed: true })
      }
      case "action": {
        const action: { type?: string; targetId?: string } = (body.action ?? {}) as {
          type?: string
          targetId?: string
        }
        if (action.type !== "usePower") return send(res, 200, { code: body.code })
        // What the power shows the President: an investigation has a target, a peek doesn't
        return send(
          res,
          200,
          action.targetId !== undefined
            ? { code: body.code, membership: "liberal" }
            : { code: body.code, policies: "liberal,fascist,liberal" },
        )
      }
      default:
        return send(res, 200, { code: body.code })
    }
  })

  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () =>
      resolve(() => new Promise((done) => server.close(() => done()))),
    )
  })
}
