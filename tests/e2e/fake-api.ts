import http, { type IncomingMessage, type Server, type ServerResponse } from "node:http"

/**
 * Stands in for the game API (SecretHitlerFirebase) during the end-to-end tests: the tests write
 * game states straight into the database emulator, so the API only has to answer. Its endpoints
 * are under /api/, like the deployed function's.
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

function uidOf(req: IncomingMessage): string | undefined {
  try {
    const token: string = (req.headers.authorization ?? "").replace("Bearer ", "")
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
      case "newGame":
        return send(res, 200, { code: NEW_GAME_CODE })
      case "playAgain":
        return send(res, 200, { code: NEXT_GAME_CODE })
      case "finishMerge":
        // No merge to finish: the email is verified with a link
        return send(res, 200, { emailVerified: false })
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
