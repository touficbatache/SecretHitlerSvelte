import { expect, test } from "@playwright/test"

import { type ApiAnswer, findLeaks, type PlayerSecret } from "./secrets"

/*
 * The full games only prove something if their secrecy check can see a leak. No server here: the
 * messages are written by hand, in the database's format.
 */

const ada: PlayerSecret = { id: "a", name: "ada", role: "liberal" }
const ben: PlayerSecret = { id: "b", name: "ben", role: "hitler" }
const cleo: PlayerSecret = { id: "c", name: "cleo", role: "fascist" }
const others: PlayerSecret[] = ["d", "e", "f", "g"].map((id) => ({ id, name: id, role: "liberal" }))
const SMALL_TABLE: PlayerSecret[] = [ada, ben, cleo, ...others.slice(0, 2)]
const LARGE_TABLE: PlayerSecret[] = [ada, ben, cleo, ...others]

/** A view with the viewer's own role, as the server sends it first. */
function view(viewer: PlayerSecret, more: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    subStatus: "election_voting",
    players: SMALL_TABLE.map(({ id, name, role }) =>
      id === viewer.id ? { id, name, role, assetReference: role } : { id, name },
    ),
    pictures: ["fascist_frog", "hitler", "liberal_1"],
    currentSession: { presidentId: "a", chancellorId: "c", voted: { b: true } },
    ...more,
  }
}

function put(path: string, value: unknown): string {
  return JSON.stringify({ t: "d", d: { a: "d", b: { p: path, d: value } } })
}

function leaks(viewer: PlayerSecret, database: string[], players: PlayerSecret[] = SMALL_TABLE) {
  return findLeaks(viewer, players, { database, api: [] })
}

test("what a player may see isn't a leak", () => {
  const messages: string[] = [
    JSON.stringify({ t: "c", d: { t: "h", d: {} } }),
    JSON.stringify({ t: "d", d: { r: 1, b: { s: "ok", d: {} } } }),
    put("ongoingGames/123456/connected", { a: true, b: false }),
    put("users/a/settings", { streamerMode: true }),
    put("reactions/123456", { b: { name: "bravo", at: 1 } }),
    put("playerViews/123456/a", view(ada, { canReact: "all" })),
    put(
      "playerViews/123456/a",
      view(ada, { subStatus: "legislativeSession_presidentDiscardingPolicy", hand: "liberal" }),
    ),
  ]
  expect(leaks(ada, messages)).toEqual([])
})

test("a role sent to a player who may not know it is a leak, even as a small change", () => {
  const first: string = put("playerViews/123456/a", view(ada))
  const role: string = put("playerViews/123456/a/players/1/role", "hitler")
  const merged: string = JSON.stringify({
    t: "d",
    d: { a: "m", b: { p: "playerViews/123456/a", d: { "players/1/membership": "fascist" } } },
  })
  expect(leaks(ada, [first, role])).toEqual(["the role of ben"])
  expect(leaks(ada, [first, merged])).toEqual(["the team of ben"])
})

test("fascists know every role, Hitler only at a small table", () => {
  const everyRole: string = put(
    "playerViews/123456/x",
    view(ben, { players: SMALL_TABLE.map(({ id, role }) => ({ id, role })) }),
  )
  const sentTo: (viewer: PlayerSecret) => string[] = ({ id }) => [everyRole.replace("/x", `/${id}`)]
  expect(leaks(cleo, sentTo(cleo), LARGE_TABLE)).toEqual([])
  expect(leaks(ben, sentTo(ben), SMALL_TABLE)).toEqual([])
  expect(leaks(ben, sentTo(ben), LARGE_TABLE)).toContain("the role of cleo")
})

test("only the President who investigated a player knows their team", () => {
  const investigation: (viewer: PlayerSecret) => string = (viewer) =>
    put(
      `playerViews/123456/${viewer.id}`,
      view(viewer, {
        subStatus: "presidentialPower_investigateLoyalty",
        currentSession: { presidentId: "a", beingInvestigatedPlayerId: "c" },
        players: [
          { id: viewer.id, role: viewer.role },
          { id: "c", membership: "fascist" },
        ],
      }),
    )
  expect(leaks(ada, [investigation(ada)])).toEqual([])
  const dee: PlayerSecret = others[0]
  expect(leaks(dee, [investigation(dee)])).toEqual(["the team of cleo"])
})

test("another player's view, the draw pile, ballots, hands and the pictures' order are leaks", () => {
  const sent: (more: Record<string, unknown>) => string[] = (more) => [
    put("playerViews/123456/b", view(ben, more)),
  ]
  // Not one of the fascists' views, who know everyone's role: Hitler's, at a small table
  expect(leaks(ada, sent({}))).toEqual(["the database sent playerViews of ben"])
  expect(leaks(ben, [put("ongoingGames/123456/players", [])])).toEqual([
    "the database sent ongoingGames",
  ])
  expect(leaks(ben, sent({ policies: { drawPile: "liberal" } }))).toEqual([
    "the database sent drawPile",
    "the new field drawPile, see VIEW_FIELDS",
  ])
  expect(leaks(ben, sent({ hand: "liberal,fascist" }))).toEqual([
    "a hand of 2 during election_voting",
  ])
  expect(leaks(ben, sent({ peekedPolicies: "liberal" }))).toEqual(["the peeked policies"])
  expect(leaks(ben, sent({ currentSession: { votes: { a: true } } }))).toEqual([
    "ballots before the end of the vote",
  ])
  expect(leaks(ben, sent({ pictures: ["liberal_1", "hitler"] }))).toEqual([
    "the order of the pictures",
  ])
})

test("a player reads the archived game as they knew it, and nobody else's view of it", () => {
  const game: string = "archivedViews/1700000000000-123456"
  expect(leaks(ben, [put(`${game}/b`, view(ben, { status: "gameEnded" }))])).toEqual([])
  expect(leaks(ben, [put(`${game}/a`, view(ada))])).toEqual([
    "the database sent archivedViews of ada",
  ])
})

test("the Chancellor's hand has 2 cards: a third one is what the President discarded", () => {
  const holding: (hand: string) => string[] = (hand) => [
    put(
      "playerViews/123456/c",
      view(cleo, { subStatus: "legislativeSession_chancellorDiscardingPolicy", hand }),
    ),
  ]
  expect(leaks(cleo, holding("fascist,liberal"))).toEqual([])
  expect(leaks(cleo, holding("fascist,fascist,liberal"))).toEqual([
    "a hand of 3 during legislativeSession_chancellorDiscardingPolicy",
  ])
})

test("a field that views didn't have before is reported, wherever it is", () => {
  const added: (path: string) => string[] = (path) => [
    put("playerViews/123456/a", view(ada)),
    put(`playerViews/123456/a/${path}`, "fascist"),
  ]
  for (const [path, field] of [
    ["nextPolicy", "nextPolicy"],
    ["currentSession/discardedPolicy", "discardedPolicy"],
    ["policies/lastDiscarded", "lastDiscarded"],
    ["players/1/party", "party"],
  ]) {
    expect(leaks(ada, added(path))).toEqual([`the new field ${field}, see VIEW_FIELDS`])
  }
})

test("the API only tells cards and teams in its answer to a presidential power", () => {
  const investigation: string = put(
    "playerViews/123456/a",
    view(ada, { currentSession: { presidentId: "a", beingInvestigatedPlayerId: "c" } }),
  )
  const answer: (move: ApiAnswer["move"], body: unknown, status?: number) => string[] = (
    move,
    body,
    status = 200,
  ) =>
    findLeaks(ada, SMALL_TABLE, {
      database: [investigation],
      api: [{ endpoint: move ? "action" : "advance", move, status, body: JSON.stringify(body) }],
    })
  const code: string = "123456"

  expect(answer({ type: "vote" }, { code })).toEqual([])
  expect(answer({ type: "vote" }, { error: { code: "PAUSED", message: "Wait" } }, 409)).toEqual([])
  expect(answer(undefined, { code, pendingTransitionAt: 1 })).toEqual([])
  for (const secret of ["membership", "hand", "assetReference", "votes"]) {
    expect(answer({ type: "vote" }, { code, [secret]: "fascist" })).toEqual([
      `${secret} in the API's answer to vote`,
    ])
    expect(answer(undefined, { code, [secret]: "fascist" })).toEqual([
      `${secret} in the API's answer to advance`,
    ])
  }
  expect(answer(undefined, { sessions: [] })).toEqual(["the API sent sessions"])

  const peek: ApiAnswer["move"] = { type: "usePower" }
  expect(answer(peek, { code, policies: "liberal,fascist,fascist" })).toEqual([])
  expect(answer(peek, { code, policies: "liberal,fascist,fascist,liberal" })).toEqual([
    "policies in the API's answer to usePower",
  ])

  // Cleo was investigated. Ben wasn't: executing him doesn't tell his team
  const on: (targetId: string) => ApiAnswer["move"] = (targetId) => ({ type: "usePower", targetId })
  expect(answer(on("c"), { code, membership: "fascist" })).toEqual([])
  expect(answer(on("c"), { code, membership: "fascist", role: "fascist" })).toEqual([
    "role in the API's answer to usePower",
  ])
  expect(answer(on("b"), { code, membership: "fascist" })).toEqual([
    "membership in the API's answer to usePower",
  ])
})
