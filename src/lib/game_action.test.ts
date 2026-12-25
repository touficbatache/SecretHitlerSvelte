import { expect, test } from "@playwright/test"

import {
  type ActionResult,
  describeFailure,
  powerActionId,
  readApiError,
  sendGameAction,
  type SendOptions,
} from "$lib/game_action"

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status })
}

function apiError(status: number, code: string): Response {
  return json(status, { error: { code, message: `${code} message` } })
}

interface FakeApi {
  post: (body: string) => Promise<Response>
  bodies: any[]
}

/** A fake POST /action: answers with `responses` in order, and records the bodies it got. */
function fakePost(responses: (Response | Error)[]): FakeApi {
  const bodies: any[] = []
  return {
    bodies,
    post: async (body: string) => {
      bodies.push(JSON.parse(body))
      const next: Response | Error | undefined = responses.shift()
      if (next === undefined) throw new Error("no more responses")
      if (next instanceof Error) throw next
      return next
    },
  }
}

const options: SendOptions = {
  newActionId: () => "action-1",
  wait: async () => undefined,
  // The middle of the range: delays without jitter
  random: () => 0.5,
}

test("sends the move with the game code and an id, and returns the response", async () => {
  const api: FakeApi = fakePost([
    json(200, { code: "123456", policies: "liberal,fascist,liberal" }),
  ])
  const result: ActionResult = await sendGameAction(
    api.post,
    "123456",
    { type: "usePower" },
    options,
  )
  expect(result).toEqual({
    ok: true,
    data: { code: "123456", policies: "liberal,fascist,liberal" },
  })
  expect(api.bodies).toEqual([
    { code: "123456", actionId: "action-1", action: { type: "usePower" } },
  ])
})

test("a network failure or a busy game is retried with the same id", async () => {
  const api: FakeApi = fakePost([
    new TypeError("Failed to fetch"),
    apiError(409, "GAME_BUSY"),
    json(200, { code: "123456" }),
  ])
  const result: ActionResult = await sendGameAction(
    api.post,
    "123456",
    { type: "vote", ja: true },
    options,
  )
  expect(result.ok).toBe(true)
  expect(api.bodies.map((body) => body.actionId)).toEqual(["action-1", "action-1", "action-1"])
})

test("gives up after the last retry, with the last error", async () => {
  const api: FakeApi = fakePost([
    new TypeError("offline"),
    new TypeError("offline"),
    new TypeError("offline"),
  ])
  const waits: number[] = []
  const result: ActionResult = await sendGameAction(
    api.post,
    "123456",
    { type: "vote", ja: true },
    { ...options, retryDelays: [100, 200], wait: async (ms: number) => void waits.push(ms) },
  )
  expect(result.ok).toBe(false)
  expect(!result.ok && result.error.code).toBe("NETWORK")
  expect(waits).toEqual([100, 200])
})

test("by default a move is retried 4 times over about 14 seconds, each wait 30% shorter or longer", async () => {
  for (const [random, expected] of [
    [0, [350, 1050, 2800, 5600]],
    [0.5, [500, 1500, 4000, 8000]],
    [1, [650, 1950, 5200, 10400]],
  ] as [number, number[]][]) {
    const api: FakeApi = fakePost(Array.from({ length: 5 }, () => apiError(409, "GAME_BUSY")))
    const waits: number[] = []
    const result: ActionResult = await sendGameAction(
      api.post,
      "123456",
      { type: "vote", ja: true },
      {
        newActionId: () => "action-1",
        wait: async (ms: number) => void waits.push(ms),
        random: () => random,
      },
    )
    expect(!result.ok && result.error.code).toBe("GAME_BUSY")
    expect(waits).toEqual(expected)
    expect(api.bodies.map((body) => body.actionId)).toEqual(Array(5).fill("action-1"))
  }
})

test("a server error or an overloaded server is retried with the same id", async () => {
  const api: FakeApi = fakePost([
    apiError(500, "INTERNAL"),
    new Response("Too many requests", { status: 429 }),
    new Response("<html>Bad gateway</html>", { status: 502 }),
    new Response("Service unavailable", { status: 503 }),
    new Response("Gateway timeout", { status: 504 }),
    json(200, { code: "123456" }),
  ])
  let retries: number = 0
  const result: ActionResult = await sendGameAction(
    api.post,
    "123456",
    { type: "vote", ja: true },
    { ...options, retryDelays: [1, 1, 1, 1, 1], onRetry: () => retries++ },
  )
  expect(result.ok).toBe(true)
  expect(retries).toBe(5)
  expect(api.bodies.map((body) => body.actionId)).toEqual(Array(6).fill("action-1"))
})

test("an answer cut short counts as a network failure, and is retried", async () => {
  const cutShort: Response = new Response("{}", { status: 200 })
  cutShort.json = async () => {
    throw new TypeError("network error")
  }
  const api: FakeApi = fakePost([cutShort, json(200, { code: "123456" })])
  const result: ActionResult = await sendGameAction(
    api.post,
    "123456",
    { type: "vote", ja: true },
    options,
  )
  expect(result.ok).toBe(true)
  expect(api.bodies).toHaveLength(2)
})

test("a move the rules or the API refuse isn't retried", async () => {
  for (const [status, code] of [
    [409, "WRONG_PHASE"],
    [403, "NOT_YOUR_TURN"],
    [409, "PAUSED"],
    [422, "INELIGIBLE"],
    [422, "INVALID_ACTION"],
    [403, "NOT_IN_GAME"],
    [404, "GAME_NOT_FOUND"],
    [400, "INVALID_REQUEST"],
    [401, "UNAUTHENTICATED"],
  ] as [number, string][]) {
    const api: FakeApi = fakePost([apiError(status, code)])
    const result: ActionResult = await sendGameAction(
      api.post,
      "123456",
      { type: "nominate", chancellorId: "bob" },
      options,
    )
    expect(result).toEqual({ ok: false, error: { code, status, message: `${code} message` } })
    expect(api.bodies).toHaveLength(1)
  }
})

test("a move that failed can be sent again with the id it had", async () => {
  const api: FakeApi = fakePost([apiError(409, "PAUSED"), json(200, { code: "123456" })])
  const move: SendOptions = { ...options, actionId: "same-move" }
  await sendGameAction(api.post, "123456", { type: "vote", ja: true }, move)
  await sendGameAction(api.post, "123456", { type: "vote", ja: true }, move)
  expect(api.bodies.map((body) => body.actionId)).toEqual(["same-move", "same-move"])
})

test("each move gets a new id", async () => {
  const api: FakeApi = fakePost([json(200, {}), json(200, {})])
  await sendGameAction(api.post, "123456", { type: "vote", ja: true }, { wait: options.wait })
  await sendGameAction(api.post, "123456", { type: "vote", ja: true }, { wait: options.wait })
  expect(api.bodies[0].actionId).not.toBe(api.bodies[1].actionId)
  expect(api.bodies[0].actionId).toMatch(/^[0-9a-f-]{36}$/)
})

test("an error that isn't the API's still gets a code, and a message fit for players", async () => {
  expect(await readApiError(new Response("<html>Bad gateway</html>", { status: 502 }))).toEqual({
    code: "INTERNAL",
    status: 502,
    message: "Something went wrong. Try again later.",
  })
  expect(await readApiError(new Response("nope", { status: 400 }))).toMatchObject({
    code: "INVALID_REQUEST",
  })
})

test("a presidential power's id is the same every time it's asked, and fits the API's format", () => {
  expect(powerActionId(1700000000000, 3)).toBe("power-1700000000000-3-")
  expect(powerActionId(1700000000000, 3)).toBe(powerActionId(1700000000000, 3))
  // Another power, another target or another game is another move
  expect(powerActionId(1700000000000, 4)).not.toBe(powerActionId(1700000000000, 3))
  expect(powerActionId(1700000000000, 3, "bob")).not.toBe(powerActionId(1700000000000, 3, "eve"))
  expect(powerActionId(1700000000001, 3)).not.toBe(powerActionId(1700000000000, 3))

  for (const id of [
    powerActionId(undefined, 0),
    powerActionId(1700000000000, 11, "AbCdEfGhIjKlMnOpQrStUvWxYz12"),
    powerActionId(1700000000000, 11, "a.b/c:d e@f".repeat(10)),
  ]) {
    expect(id).toMatch(/^[A-Za-z0-9_-]{1,64}$/)
  }
})

test("each kind of failure has its own message, and says whether trying again can work", () => {
  const failure: (code: string) => { message: string; canRetry: boolean } = (code: string) =>
    describeFailure({ code, status: 0, message: "" })

  expect(failure("WRONG_PHASE")).toEqual({ message: "The game has moved on.", canRetry: false })
  expect(failure("NOT_YOUR_TURN")).toEqual({ message: "It's not your turn.", canRetry: false })
  expect(failure("PAUSED")).toEqual({
    message: "The game is paused for a moment. Try again shortly.",
    canRetry: true,
  })
  expect(failure("INELIGIBLE").canRetry).toBe(false)
  expect(failure("INVALID_ACTION").canRetry).toBe(false)
  for (const code of ["NETWORK", "GAME_BUSY", "INTERNAL", "UNAUTHENTICATED", "SOMETHING_NEW"]) {
    expect(failure(code).canRetry).toBe(true)
    expect(failure(code).message.length).toBeGreaterThan(0)
  }
  const messages: string[] = ["WRONG_PHASE", "NOT_YOUR_TURN", "PAUSED", "GAME_BUSY", "NETWORK"].map(
    (code) => failure(code).message,
  )
  expect(new Set(messages).size).toBe(messages.length)
})
