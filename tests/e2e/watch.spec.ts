import { expect, type Locator, type Page, test } from "@playwright/test"

import {
  endScreen,
  apiCalls,
  board,
  db,
  gameInProgress,
  isConnected,
  isNewLook,
  resetApi,
  SAM,
  setPublicGames,
  shownBallots,
  signIn,
} from "./helpers"

/*
 * Watching a public game, as someone who isn't a player of it.
 */

test.describe.configure({ mode: "default" })

const CODE: string = "700070"
const NOT_OPEN: string = "This game isn't open to spectators"

let sam: Page

test.beforeAll(async ({ browser }) => {
  sam = await (await browser.newContext()).newPage()
  await signIn(sam, SAM)
})

test.beforeEach(async () => {
  await resetApi()
})

/** Every picture that tells a player's role. The new look's head for an unknown player doesn't. */
const rolePictures: (page: Page) => Locator = (page) =>
  isNewLook
    ? page
        .locator('img[src*="portrait-"]:not([src*="portrait-neutral"]):visible')
        .or(page.getByLabel(/^Secret role/))
    : page.locator('[class*="bg-player-"]:visible, [class*="bg-card-role-hitler"]:visible')

test("the Watch button opens a public game, and shows a vote and a policy without any role", async () => {
  await db("PUT", `ongoingGames/${CODE}`, gameInProgress({ visibility: "public" }))
  await setPublicGames([
    { code: CODE, createdAt: Date.now(), playerCount: 5, visibility: "public", status: "election" },
  ])
  await sam.goto("/joinGame")
  await sam.getByRole("button", { name: "Watch" }).click()
  await sam.waitForURL(`**/watch/${CODE}`)
  await resetApi()

  await expect(sam.getByText("The President is choosing their Chancellor")).toBeVisible({
    timeout: 20_000,
  })
  // Everyone at the table is listed, the last one included
  for (const name of ["alice", "bob", "carol", "dave", "eve"]) {
    await expect(sam.getByText(name, { exact: true }).filter({ visible: true })).toHaveCount(1)
  }

  await db("PATCH", `ongoingGames/${CODE}`, {
    subStatus: "election_voting",
    currentSession: { presidentId: "carol", chancellorId: "eve", votes: { dave: true } },
  })
  await expect(
    sam.getByText(isNewLook ? "Waiting for 4 players" : "A vote is taking place"),
  ).toBeVisible()
  // Dave has voted, and only the back of the ballot shows
  await expect(shownBallots(sam, "back").filter({ visible: true })).toHaveCount(1)
  for (const side of ["ja", "nein"] as const) await expect(shownBallots(sam, side)).toHaveCount(0)
  await expect(sam.getByRole("button", { name: "Vote" })).toHaveCount(0)

  await db("PATCH", `ongoingGames/${CODE}`, {
    subStatus: "election_votingEnded",
    pendingTransition: { at: Date.now() - 1000, kind: "beginLegislativeSession" },
    currentSession: {
      presidentId: "carol",
      chancellorId: "eve",
      hasSucceeded: true,
      votes: { "alice-uid": true, "bob-uid": false, carol: true, dave: true, eve: true },
    },
  })
  await expect(sam.getByText("The Government has succeeded")).toBeVisible()
  await expect(shownBallots(sam, "ja").filter({ visible: true })).toHaveCount(4)
  await expect(shownBallots(sam, "nein").filter({ visible: true })).toHaveCount(1)

  await db("PATCH", `ongoingGames/${CODE}`, {
    status: "legislativeSession",
    subStatus: "legislativeSession_sessionEndedWithPolicyEnactment",
    currentSession: { presidentId: "carol", chancellorId: "eve", enactedPolicy: "fascist" },
    policies: { drawPile: "liberal,liberal,fascist", board: { liberal: 0, fascist: 1 } },
  })
  await expect(sam.getByText("A fascist policy was enacted")).toBeVisible()
  await expect(board(sam)).toHaveText(/fascist policies 1 of 6/)

  await expect(rolePictures(sam)).toHaveCount(0)
  // Long enough for the pause that was already over: the players' apps end it, not this one
  await sam.waitForTimeout(3000)
  expect(await apiCalls()).toEqual([])
  expect(await isConnected(CODE, SAM.uid)).toBeNull()
})

test("a game that turns private closes at once, and opens again when it's public", async () => {
  await db("PATCH", `ongoingGames/${CODE}`, { visibility: "private" })
  await expect(sam.getByText(NOT_OPEN)).toBeVisible({ timeout: 2000 })
  await expect(board(sam)).toHaveCount(0)

  await db("PATCH", `ongoingGames/${CODE}`, { visibility: "public" })
  await expect(board(sam)).toHaveCount(1)
})

test("a waiting room, a game that doesn't exist and a wrong code can't be watched", async () => {
  await db(
    "PUT",
    "ongoingGames/700071",
    gameInProgress({ visibility: "public", status: "waiting", subStatus: null }),
  )
  for (const code of ["700071", "700079", "nonsense"]) {
    await sam.goto(`/watch/${code}`)
    await expect(sam.getByText(NOT_OPEN)).toBeVisible()
  }
})

test("the end shows every role, without Play again, and leaving keeps the spectator's own game", async () => {
  // Sam plays in another game, and left it for now
  const ownCode: string = "700072"
  const ownGame: any = gameInProgress()
  ownGame.players[4] = { ...ownGame.players[4], id: SAM.uid, name: "sam" }
  ownGame.connected = { [SAM.uid]: false }
  await db("PUT", `ongoingGames/${ownCode}`, ownGame)
  await sam.evaluate((code) => localStorage.setItem("gameCode", code), ownCode)

  await sam.goto(`/watch/${CODE}`)
  await expect(board(sam)).toHaveCount(1)
  await expect(rolePictures(sam)).toHaveCount(0)
  await db("PATCH", `ongoingGames/${CODE}`, {
    status: "gameEnded",
    subStatus: "gameEnded_fascist",
    pendingTransition: null,
    currentSession: null,
    nextGameCode: "700073",
    policies: { drawPile: "liberal", board: { liberal: 0, fascist: 6 } },
  })
  await expect(endScreen(sam)).toBeVisible()
  await expect(sam.getByText("Six fascist policies were enacted")).toBeVisible()
  const roles: string = isNewLook ? 'img[src*="portrait-"]' : '[class*="bg-player-"]'
  await expect(sam.locator(`.z-max ${roles}`)).toHaveCount(5)
  await expect(sam.getByRole("button", { name: "Play again" })).toHaveCount(0)

  await sam.getByRole("button", { name: "See the board" }).click()
  await sam.getByRole("button", { name: isNewLook ? "See the result" : "The game is over" }).click()
  await sam.getByRole("button", { name: "Leave", exact: false }).last().click()
  await sam.waitForURL((url) => url.pathname === "/")
  expect(await sam.evaluate(() => localStorage.getItem("gameCode"))).toBe(ownCode)
  expect(await isConnected(ownCode, SAM.uid)).toBe(false)
  expect(await isConnected(CODE, SAM.uid)).toBeNull()

  // The board's own button leaves the same way, without asking
  await sam.goto(`/watch/${CODE}`)
  await sam.getByRole("button", { name: "See the board" }).click()
  await sam.locator('button[title="Stop watching"]:visible').click()
  await sam.waitForURL((url) => url.pathname === "/")
  expect(await sam.evaluate(() => localStorage.getItem("gameCode"))).toBe(ownCode)
  // The home page loads the player's games, for the wins
  const calls: string[] = (await apiCalls()).map(({ endpoint }) => endpoint)
  expect(calls.filter((endpoint) => endpoint !== "getGamesForSelf")).toEqual([])
})
