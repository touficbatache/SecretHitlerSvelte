import {
  type Browser,
  expect,
  type Locator,
  type Page,
  test,
  type WebSocketRoute,
} from "@playwright/test"

import { NEW_GAME_CODE, NEXT_GAME_CODE } from "./fake-api"
import {
  ALICE,
  apiCalls,
  archiveGame,
  board,
  BOB,
  closeLobby,
  createUsers,
  db,
  endScreen,
  enterGame,
  gameInProgress,
  isConnected,
  isNewLook,
  playfulButton,
  rawDb,
  reconnectBanner,
  resetApi,
  SAM,
  setGamesForSelf,
  signIn,
  type TestUser,
  until,
} from "./helpers"

/*
 * The server archives a game as soon as it ends: nothing is left under its code, and its phones go
 * on with their own last view of it. The same for a game that everyone gave up, and for a lobby
 * where nothing happened.
 */

test.describe.configure({ mode: "default" })

const HOUR_MS: number = 60 * 60 * 1000

let alice: Page
let bob: Page

async function playerPage(browser: Browser, user: TestUser): Promise<Page> {
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user)
  return page
}

test.beforeAll(async ({ browser }) => {
  alice = await playerPage(browser, ALICE)
  bob = await playerPage(browser, BOB)
})

test.beforeEach(async () => {
  await resetApi()
})

const OVER: Record<string, unknown> = {
  status: "gameEnded",
  subStatus: "gameEnded_liberal",
  currentSession: null,
  pendingTransition: null,
  policies: { drawPile: "liberal,fascist", board: { liberal: 5, fascist: 2 } },
}

const pathOf: (page: Page) => string = (page) => new URL(page.url()).pathname

const isAtTable: (page: Page) => Promise<void> = async (page) =>
  expect(board(page)).toHaveCount(1, { timeout: 20_000 })

/** The buttons of the end screen. The board has its own "Leave", an icon with a title. */
const endButton: (page: Page, label: string) => Locator = (page, label) =>
  playfulButton(page, label).and(page.locator("button:not([title])"))

const seeBoard: (page: Page) => Promise<void> = (page) => endButton(page, "See the board").click()

const seeResult: (page: Page) => Promise<void> = (page) =>
  page.getByRole("button", { name: isNewLook ? "See the result" : "The game is over" }).click()

async function expectLiberalsWon(page: Page): Promise<void> {
  await expect(endScreen(page)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText("Five liberal policies were enacted")).toBeVisible()
}

/** Both play a game, which ends and is archived in the same second. */
async function endGame(code: string, endedAt?: number): Promise<string> {
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  await Promise.all([enterGame(alice, code, "/gameplay"), enterGame(bob, code, "/gameplay")])
  await Promise.all([alice, bob].map(isAtTable))
  await db("PATCH", `ongoingGames/${code}`, OVER)
  return archiveGame(code, { endedAt })
}

test("when a game ends, its phones stay on it: the board, the result, and after a reload", async () => {
  const code: string = "700201"
  await endGame(code)
  expect(await rawDb("GET", `playerViews/${code}`)).toBeNull()

  for (const page of [alice, bob]) {
    await expectLiberalsWon(page)
    await seeBoard(page)
    await expect(endScreen(page)).toHaveCount(0)
    await expect(board(page)).toHaveText(/Liberal policies 5 of 5, fascist policies 2 of 6/)
    // Long enough for a player who isn't there to show as such
    await page.waitForTimeout(3000)
    await expect(reconnectBanner(page)).toHaveCount(0)
    expect(pathOf(page)).toBe("/gameplay")
    await seeResult(page)
    await expectLiberalsWon(page)
  }

  await alice.reload()
  await expectLiberalsWon(alice)
  // Another page, then the browser's own way back
  await alice.goto("/history")
  await alice.goBack()
  await expectLiberalsWon(alice)
  expect(pathOf(alice)).toBe("/gameplay")
  // The server has nothing more to say about it
  const asked: string[] = (await apiCalls()).map(({ endpoint }) => endpoint)
  expect(asked.filter((endpoint) => endpoint !== "getGamesForSelf")).toEqual([])
  // Nor does a phone write its presence in a game that is gone
  expect(await rawDb("GET", `ongoingGames/${code}`)).toBeNull()

  await endButton(alice, "Leave").click()
  await alice.waitForURL((url) => url.pathname === "/")
  await alice.goto("/gameplay")
  await alice.waitForURL((url) => url.pathname === "/")
})

test("a phone that was asleep when the game ended shows who won", async ({ browser }) => {
  const page: Page = await (await browser.newContext()).newPage()
  // Its connection to the database: cut while it sleeps
  let isAsleep: boolean = false
  const sockets: WebSocketRoute[] = []
  await page.routeWebSocket(/\/\.ws\?/, (socket) => {
    if (isAsleep) return void socket.close()
    socket.connectToServer()
    sockets.push(socket)
  })
  await page.route(/\/\.lp\?/, (route) => (isAsleep ? route.abort() : route.continue()))

  await signIn(page, BOB)
  const code: string = "700202"
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  await enterGame(page, code, "/gameplay")
  await isAtTable(page)

  isAsleep = true
  for (const socket of sockets) await socket.close()
  await until(async () => (await isConnected(code, BOB.uid)) === false, "the phone asleep")
  await db("PATCH", `ongoingGames/${code}`, OVER)
  await archiveGame(code)
  await page.waitForTimeout(1000)
  await expect(endScreen(page)).toHaveCount(0)

  isAsleep = false
  await page.evaluate(() => {
    window.dispatchEvent(new Event("offline"))
    window.dispatchEvent(new Event("online"))
  })
  await expectLiberalsWon(page)
  expect(pathOf(page)).toBe("/gameplay")
  await page.context().close()
})

test("Play again finds the finished game by its place in the archive, also after a reload", async () => {
  const code: string = "700203"
  const key: string = await endGame(code)
  await db(
    "PUT",
    `ongoingGames/${NEXT_GAME_CODE}`,
    gameInProgress({ status: "waiting", subStatus: null, currentSession: null, startedAt: null }),
  )
  await expectLiberalsWon(alice)
  await expectLiberalsWon(bob)
  await bob.reload()

  for (const page of [alice, bob]) {
    await endButton(page, "Play again").click()
    await page.waitForURL("**/waitingRoom")
  }
  const asked: unknown[] = (await apiCalls())
    .filter(({ endpoint }) => endpoint === "playAgain")
    .map(({ body }) => body)
  expect(asked).toEqual([
    { code, id: key },
    { code, id: key },
  ])
})

test("Play again goes away an hour after the end", async () => {
  // Under half a minute is left, for a slow machine too
  await endGame("700204", Date.now() - HOUR_MS + 25_000)
  await expectLiberalsWon(alice)
  await expect(endButton(alice, "Play again")).toBeVisible()
  await expect(endButton(alice, "Play again")).toHaveCount(0, { timeout: 30_000 })
  await expect(endButton(alice, "Leave")).toBeVisible()

  await alice.reload()
  await expectLiberalsWon(alice)
  await expect(endButton(alice, "Play again")).toHaveCount(0)
})

test("someone who was watching keeps the end, also after a reload, and a stranger has nothing", async ({
  browser,
}) => {
  const sam: Page = await playerPage(browser, SAM)
  const code: string = "700205"
  await db("PUT", `ongoingGames/${code}`, gameInProgress({ visibility: "public" }))
  await sam.goto(`/watch/${code}`)
  await isAtTable(sam)
  await until(
    async () => (await rawDb("GET", `watchers/${code}/${SAM.uid}`)) === true,
    "Sam among those who watch",
  )
  await db("PATCH", `ongoingGames/${code}`, OVER)
  await archiveGame(code)

  await expectLiberalsWon(sam)
  await expect(endButton(sam, "Play again")).toHaveCount(0)
  // The code may be another game's soon: the address no longer has it
  await sam.waitForURL("**/history/*")
  expect(sam.url()).not.toContain(code)
  await sam.reload()
  await expectLiberalsWon(sam)
  await expect(endButton(sam, "Play again")).toHaveCount(0)
  await seeBoard(sam)
  await isAtTable(sam)

  // The same game for someone who neither played nor watched it
  const address: string = sam.url()
  const stranger: TestUser = { uid: "stranger-uid", name: "tom", phoneNumber: "+15550000020" }
  await createUsers([stranger])
  const tom: Page = await playerPage(browser, stranger)
  await tom.goto(address)
  await expect(tom.getByRole("alert")).toHaveText("This game can't be opened")
  await playfulButton(tom, "Home").click()
  await tom.waitForURL((url) => url.pathname === "/")
  await tom.goto("/history/nonsense!")
  await expect(tom.getByRole("alert")).toHaveText("This game can't be opened")
  await tom.context().close()
  await sam.context().close()
})

test("an old game opens from Game history without its code, and leaves the current game alone", async () => {
  const code: string = "700206"
  const createdAt: number = Date.now() - 24 * HOUR_MS
  await db("PUT", `ongoingGames/${code}`, { ...gameInProgress(OVER), createdAt })
  await archiveGame(code, { endedAt: createdAt + HOUR_MS })
  // The code is another game's by now
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  await setGamesForSelf([
    {
      code,
      createdAt,
      playerCount: 5,
      visibility: "private",
      status: "gameEnded",
      subStatus: "gameEnded_liberal",
      archived: true,
    },
  ])
  const ownCode: string = "700207"
  await alice.evaluate((code) => localStorage.setItem("gameCode", code), ownCode)

  await alice.goto("/history")
  await playfulButton(alice, "View").click()
  await expectLiberalsWon(alice)
  expect(pathOf(alice)).toMatch(/^\/history\/[0-9a-z]+$/)
  expect(alice.url()).not.toContain(code)
  await expect(endButton(alice, "Play again")).toHaveCount(0)
  await expect(endButton(alice, "Leave")).toHaveCount(0)

  // From the board too, without a question
  await seeBoard(alice)
  await alice.locator('button[title="Back"]:visible').first().click()
  await alice.waitForURL("**/history")
  expect(await alice.evaluate(() => localStorage.getItem("gameCode"))).toBe(ownCode)
  expect((await apiCalls()).filter(({ endpoint }) => endpoint === "joinGame")).toEqual([])
})

test("a game that everyone gave up shows as it was left, in the history", async () => {
  const code: string = "700208"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({ policies: { drawPile: "liberal", board: { liberal: 2, fascist: 1 } } }),
  )
  await enterGame(alice, code, "/gameplay")
  await isAtTable(alice)
  await archiveGame(code)

  await alice.waitForURL("**/history/*")
  await expect(board(alice)).toHaveText(/Liberal policies 2 of 5, fascist policies 1 of 6/)
  await expect(
    alice.getByText("This game was never finished").filter({ visible: true }),
  ).toHaveCount(1)
  await expect(endScreen(alice)).toHaveCount(0)
  // There is nothing to come back to
  expect(await alice.evaluate(() => localStorage.getItem("gameCode"))).toBeNull()
  // The others' roles stay secret
  const views: Record<string, any> = Object.values(await rawDb("GET", "archivedViews")).find(
    (views: any) => views[ALICE.uid]?.status === "election",
  ) as Record<string, any>
  expect(views[ALICE.uid].players.filter((player: any) => player.role !== undefined)).toHaveLength(
    1,
  )
  await alice.reload()
  await isAtTable(alice)
})

test("a lobby closed for an hour without news says so, then and to a phone that comes back", async () => {
  const lobby: Record<string, unknown> = gameInProgress({
    status: "waiting",
    subStatus: null,
    currentSession: null,
    startedAt: null,
  })
  const code: string = "700209"
  await db("PUT", `ongoingGames/${code}`, lobby)
  await Promise.all([enterGame(alice, code, "/waitingRoom"), enterGame(bob, code, "/waitingRoom")])
  await until(
    async () =>
      (await isConnected(code, ALICE.uid)) === true && (await isConnected(code, BOB.uid)) === true,
    "both in the lobby",
  )
  // Bob's phone sleeps, and opens the app again later
  await bob.goto("about:blank")
  await closeLobby(code)

  const message: string = "Nobody joined or left for an hour, so we closed it."
  await expect(alice.getByText(message)).toBeVisible()
  await bob.goto("/waitingRoom")
  await expect(bob.getByText(message)).toBeVisible({ timeout: 20_000 })

  await playfulButton(bob, "Home").click()
  await bob.waitForURL((url) => url.pathname === "/")
  await expect(bob.getByText(message)).toHaveCount(0)

  await db("PUT", `ongoingGames/${NEW_GAME_CODE}`, { ...lobby })
  await playfulButton(alice, "Create game").last().click()
  await alice.waitForURL("**/waitingRoom")
  await until(
    async () => (await isConnected(NEW_GAME_CODE, ALICE.uid)) === true,
    "alice in the new lobby",
  )
  await expect(alice.getByText(message)).toHaveCount(0)
})
