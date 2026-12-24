import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  ALICE,
  apiCalls,
  BOB,
  db,
  enterGame,
  failApi,
  gameInProgress,
  isConnected,
  NEWCOMER,
  pinBoxes,
  resetApi,
  setGamesForSelf,
  signIn,
  sleep,
  type TestUser,
  until,
} from "./helpers"

/*
 * Small state bugs: a button that stayed disabled, a pick that was undone, a game code that
 * stayed on screen, pages that ended blank or spinning.
 */

let alice: Page

async function playerPage(browser: Browser, user: TestUser): Promise<Page> {
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user)
  return page
}

test.beforeAll(async ({ browser }) => {
  alice = await playerPage(browser, ALICE)
})

test.beforeEach(async () => {
  await resetApi()
  await db("DELETE", `users/${ALICE.uid}`)
})

/** The window over the board that shows `text`: the previous phase's may still be fading out. */
const phaseWindow: (page: Page, text: string) => Locator = (page, text) =>
  page.locator(".z-max").filter({ hasText: text })

/** A playful button: its label is drawn twice, so its name reads "Label Label". */
const playfulButton: (within: Locator | Page, label: string) => Locator = (within, label) =>
  within.getByRole("button", { name: new RegExp(`^${label}( ${label})?$`) })

/** The moves of this kind sent to the API for a game. */
async function powerTargets(code: string): Promise<unknown[]> {
  return (await apiCalls())
    .filter((call) => call.endpoint === "action" && call.body.code === code)
    .filter((call) => call.body.action?.type === "usePower")
    .map((call) => call.body.action.targetId)
}

const aGame: (code: string) => Record<string, unknown> = (code) => ({
  code,
  createdAt: Date.now(),
  playerCount: 5,
  startedAt: Date.now(),
  visibility: "private",
  status: "election",
  subStatus: "election_presidentChoosingChancellor",
})

/** The game code's digits as Game history shows them: "••••••" when hidden. */
async function shownCode(page: Page): Promise<string> {
  const digits: string[] = await page.locator("td span.bg-button-500:visible").allInnerTexts()
  return digits.map((digit) => digit.trim()).join("")
}

test("the app reaches the API although PUBLIC_API_URL is typed without its final slash", async () => {
  // See playwright.config.ts: the API is at ".../api", and its endpoints under "/api/"
  await alice.goto("/history")
  await until(
    async () =>
      (
        await apiCalls()
      ).some((call) => call.endpoint === "getGamesForSelf" && call.uid === ALICE.uid),
    "the call to reach the API",
  )
})

test("the same President can investigate a second time in one game", async () => {
  const code: string = "700031"
  const investigation: (fascistPolicies: number) => Record<string, unknown> = (
    fascistPolicies,
  ) => ({
    status: "presidentialPower",
    subStatus: "presidentialPower_investigateLoyalty",
    presidentialPower: null,
    currentSession: { presidentId: ALICE.uid, chancellorId: BOB.uid },
    policies: {
      drawPile: "liberal,liberal,fascist,fascist,fascist",
      board: { liberal: 0, fascist: fascistPolicies },
    },
  })
  await db("PUT", `ongoingGames/${code}`, gameInProgress(investigation(1)))
  await enterGame(alice, code, "/gameplay")
  const choosing: Locator = phaseWindow(alice, "Investigate a player's loyalty")
  const investigate: Locator = playfulButton(choosing, "Investigate")

  await choosing.getByRole("button", { name: "carol" }).click()
  await investigate.click()
  await until(async () => (await powerTargets(code)).length === 1, "the first investigation")

  // The server shows the card, then the game goes on with other Presidents
  await db("PATCH", `ongoingGames/${code}`, {
    presidentialPower: "consumed",
    currentSession: {
      presidentId: ALICE.uid,
      chancellorId: BOB.uid,
      beingInvestigatedPlayerId: "carol",
    },
  })
  await db("PATCH", `ongoingGames/${code}/players/2`, { isInvestigated: true })
  await phaseWindow(alice, "You're seeing carol's").waitFor()
  await db("PATCH", `ongoingGames/${code}`, {
    status: "election",
    subStatus: "election_presidentChoosingChancellor",
    presidentialPower: null,
    currentSession: { presidentId: "dave" },
  })
  await alice.getByText("The President is choosing their Chancellor").waitFor()

  // Alice is President again when the second fascist policy is enacted
  await db("PATCH", `ongoingGames/${code}`, investigation(2))
  await choosing.getByRole("button", { name: "dave" }).click()
  await expect(investigate).toBeEnabled()
  await investigate.click()
  await until(async () => (await powerTargets(code)).length === 2, "the second investigation")
  expect(await powerTargets(code)).toEqual(["carol", "dave"])
})

test("a player's connection changing doesn't undo the President's pick for the special election", async () => {
  const code: string = "700032"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      status: "presidentialPower",
      subStatus: "presidentialPower_callSpecialElection",
      currentSession: { presidentId: ALICE.uid, chancellorId: BOB.uid },
      connected: { [ALICE.uid]: false, [BOB.uid]: true, carol: true, dave: true, eve: true },
      policies: {
        drawPile: "liberal,liberal,fascist,fascist,fascist",
        board: { liberal: 0, fascist: 3 },
      },
    }),
  )
  await enterGame(alice, code, "/gameplay")
  await until(async () => (await isConnected(code, ALICE.uid)) === true, "alice connected")
  const connectionWarnings: Locator = alice.locator(".animate-blink")
  await expect(connectionWarnings).toHaveCount(0)

  const choosing: Locator = phaseWindow(alice, "Choose the next President")
  await choosing.getByRole("button", { name: "eve" }).click()
  const designate: Locator = playfulButton(choosing, "Designate")
  await expect(designate).toBeEnabled()

  // Carol's connection drops: the page gets new game data while alice has picked but not designated
  await db("PUT", `ongoingGames/${code}/connected/carol`, false)
  await expect(connectionWarnings).not.toHaveCount(0)
  await expect(designate).toBeEnabled()
  await designate.click()
  await until(async () => (await powerTargets(code)).length === 1, "the designation")
  expect(await powerTargets(code)).toEqual(["eve"])
})

test("in Game history, the code hides again when the mouse is released away from the reveal button", async () => {
  await db("PUT", `users/${ALICE.uid}/settings`, { streamerMode: true })
  await setGamesForSelf([aGame("700033")])
  await alice.goto("/history")
  await expect.poll(() => shownCode(alice)).toBe("••••••")

  // The row's buttons: copy, then hold to reveal
  const reveal: Locator = alice.locator("td").first().locator("button:visible").nth(1)
  await reveal.hover()
  await alice.mouse.down()
  await expect.poll(() => shownCode(alice)).toBe("700033")
  await alice.mouse.move(5, 5)
  expect(await shownCode(alice)).toBe("700033")
  await alice.mouse.up()
  await expect.poll(() => shownCode(alice)).toBe("••••••")

  // Released on the button, as before
  await reveal.hover()
  await alice.mouse.down()
  await expect.poll(() => shownCode(alice)).toBe("700033")
  await alice.mouse.up()
  await expect.poll(() => shownCode(alice)).toBe("••••••")
})

test("in a game, the code hides again when the mouse is released away from the Reveal button", async () => {
  const code: string = "700034"
  await db("PUT", `users/${ALICE.uid}/settings`, { streamerMode: true })
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  await enterGame(alice, code, "/gameplay")
  await alice.getByText("The President is choosing their Chancellor").waitFor()
  await playfulButton(alice, "Minimize").click()

  // The "Game info" button of the side panel
  await alice.locator("button.justify-self-start").click()
  const codeInput: Locator = pinBoxes(alice).first()
  await expect(codeInput).toHaveAttribute("type", "password")

  await playfulButton(alice, "Reveal").hover()
  await alice.mouse.down()
  await expect(codeInput).toHaveAttribute("type", "number")
  await alice.mouse.move(5, 5)
  await alice.mouse.up()
  await expect(codeInput).toHaveAttribute("type", "password")
})

test("Game history hides the codes when streamer mode turns out to be on after the page opened", async () => {
  // The page opens with streamer mode off, and without the games
  await failApi("getGamesForSelf", 500)
  await alice.goto("/history")
  await alice.getByText("Couldn't load your games (500).").waitFor()

  // Streamer mode was turned on, on another device: the next load brings it
  await db("PUT", `users/${ALICE.uid}/settings`, { streamerMode: true })
  await resetApi()
  await setGamesForSelf([aGame("700035")])
  await playfulButton(alice, "Try again").click()
  await expect.poll(() => shownCode(alice)).toBe("••••••")
})

test("streamer mode stays on when the settings can't be read", async ({ browser }) => {
  await db("PUT", `users/${ALICE.uid}/settings`, { streamerMode: true })
  const streamer: Page = await playerPage(browser, ALICE)
  const streamerMode: (state: string) => Locator = (state) =>
    streamer.getByRole("button", { name: `Streamer mode: ${state}` })
  await streamer.getByRole("button", { name: "Menu" }).click()
  await expect(streamerMode("on")).toBeVisible()

  // The database stops answering: its socket opens but stays silent, its other requests fail
  await streamer.routeWebSocket(/:9000\//, () => undefined)
  await streamer.route(/:9000\//, (route) => route.abort())
  await streamer.reload()
  await streamer.getByRole("button", { name: "Menu" }).click()
  await expect(streamerMode("on")).toBeVisible({ timeout: 15_000 })

  // A device that never read the settings hides the code rather than show it
  await streamer.evaluate(() => localStorage.removeItem("userSettings"))
  await streamer.reload()
  await streamer.getByRole("button", { name: "Menu" }).click()
  await expect(streamerMode("on")).toBeVisible({ timeout: 15_000 })
  await streamer.context().close()
})

test("/logout signs the player out and ends on the login page", async ({ browser }) => {
  const page: Page = await playerPage(browser, ALICE)
  await page.goto("/logout")
  await page.waitForURL("**/login", { timeout: 15_000 })
  await expect(page.getByRole("button", { name: "Send OTP" })).toBeVisible()

  // Signed out for good: the home page sends back to the login page
  await page.goto("/")
  await page.waitForURL("**/login", { timeout: 15_000 })

  // With nobody signed in, /logout doesn't stay blank either
  await page.goto("/logout")
  await page.waitForURL("**/login", { timeout: 15_000 })
  await page.context().close()
})

test("a signed-out visitor who opens /createGame is sent to the login page", async ({
  browser,
}) => {
  const visitor: Page = await (await browser.newContext()).newPage()
  await visitor.goto("/createGame")
  await visitor.waitForURL("**/login", { timeout: 15_000 })
  await visitor.context().close()
})

test("a player without a nickname is asked for one on /createGame, and no game is created yet", async ({
  browser,
}) => {
  const newcomer: Page = await playerPage(browser, NEWCOMER)
  await newcomer.goto("/createGame")
  await newcomer.getByText("Choose a nickname").waitFor()
  // The page waits a second before it creates the game
  await sleep(2500)
  expect((await apiCalls()).filter((call) => call.endpoint === "newGame")).toEqual([])
  await expect(newcomer.getByText("Creating game...")).toHaveCount(0)
  await newcomer.context().close()
})
