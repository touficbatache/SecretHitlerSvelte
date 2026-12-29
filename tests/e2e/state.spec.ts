import {
  type Browser,
  type BrowserContext,
  type CDPSession,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test"

import { NEW_GAME_CODE } from "./fake-api"
import {
  ALICE,
  apiCalls,
  archiveGame,
  ballotToPick,
  board,
  BOB,
  createUsers,
  db,
  endScreen,
  enterGame,
  expectNickname,
  failApi,
  gameInfo,
  gameInProgress,
  homeNickname,
  INVESTIGATE,
  isConnected,
  isNewLook,
  NEWCOMER,
  openMenu,
  openNickname,
  phoneLink,
  pickingPlace,
  pinBoxes,
  playerToPick,
  playfulButton,
  requestSmsCode,
  resetApi,
  saveNickname,
  setGamesForSelf,
  setPublicGames,
  signIn,
  sleep,
  streamerMode,
  type TestUser,
  until,
  updateUser,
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
  const digit: string = isNewLook ? "li .number > span" : "td span.bg-button-500:visible"
  const digits: string[] = await page.locator(digit).allInnerTexts()
  return digits.map((digit) => digit.trim()).join("")
}

/** How many calls an endpoint got since the last reset. */
async function callsTo(endpoint: string): Promise<number> {
  return (await apiCalls()).filter((call) => call.endpoint === endpoint).length
}

/** The request that saves a player's nickname in their Firebase account. */
const SAVE_PROFILE: RegExp = /accounts:update/

/** Marks the open page: the mark is gone if the page reloads. */
async function setMarker(page: Page): Promise<void> {
  await page.evaluate(() => ((window as unknown as { marker: boolean }).marker = true))
}

async function hasMarker(page: Page): Promise<boolean> {
  return page.evaluate(() => (window as unknown as { marker?: boolean }).marker === true)
}

/** Counts the navigations from now on: each one writes to the browser's history. */
async function countNavigations(page: Page): Promise<() => Promise<number>> {
  await page.evaluate(() => {
    const counter: { navigations: number } = window as unknown as { navigations: number }
    counter.navigations = 0
    for (const method of ["pushState", "replaceState"] as const) {
      const write: History["pushState"] = history[method].bind(history)
      history[method] = (...args) => {
        counter.navigations++
        write(...args)
      }
    }
  })
  return () =>
    page.evaluate(
      () => (window as unknown as { navigations: number | undefined }).navigations ?? -1,
    )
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
  const choosing: Locator = pickingPlace(alice, INVESTIGATE)
  const investigate: Locator = playfulButton(choosing, "Investigate")

  await playerToPick(choosing, "carol").click()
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
  await phaseWindow(
    alice,
    isNewLook ? "carol's party membership card" : "You're seeing carol's",
  ).waitFor()
  await db("PATCH", `ongoingGames/${code}`, {
    status: "election",
    subStatus: "election_presidentChoosingChancellor",
    presidentialPower: null,
    currentSession: { presidentId: "dave" },
  })
  await alice.getByText("The President is choosing their Chancellor").waitFor()

  // Alice is President again when the second fascist policy is enacted
  await db("PATCH", `ongoingGames/${code}`, investigation(2))
  await playerToPick(choosing, "dave").click()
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
  const connectionWarnings: Locator = isNewLook
    ? alice.getByRole("radio", { name: "reconnecting" })
    : alice.locator(".animate-blink")
  await expect(connectionWarnings).toHaveCount(0)

  const choosing: Locator = pickingPlace(alice, "Choose the next President")
  await playerToPick(choosing, "eve").click()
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
  const reveal: Locator = isNewLook
    ? alice.getByRole("button", { name: "Hold to show the codes" })
    : alice.locator("td").first().locator("button:visible").nth(1)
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
  if (!isNewLook) await playfulButton(alice, "Minimize").click()

  await gameInfo(alice).click()
  const expectHidden: (isHidden: boolean) => Promise<void> = async (isHidden) => {
    // The new look has no fields: the code is a picture, with a name for screen readers
    if (isNewLook) {
      const code: Locator = alice.getByRole("img", { name: /^(Hidden code|700034)$/ })
      await expect(code).toHaveText(isHidden ? /^(\s*•\s*){6}$/ : /^\s*7\s*0\s*0\s*0\s*3\s*4\s*$/)
    } else {
      const type: string = isHidden ? "password" : "text"
      await expect(pinBoxes(alice).first()).toHaveAttribute("type", type)
    }
  }
  await expectHidden(true)

  await playfulButton(alice, "Reveal").hover()
  await alice.mouse.down()
  await expectHidden(false)
  await alice.mouse.move(5, 5)
  await alice.mouse.up()
  await expectHidden(true)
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
  await openMenu(streamer)
  await expect(streamerMode(streamer, "on")).toBeVisible()

  // The database stops answering: its socket opens but stays silent, its other requests fail
  await streamer.routeWebSocket(/:9000\//, () => undefined)
  await streamer.route(/:9000\//, (route) => route.abort())
  await streamer.reload()
  await openMenu(streamer)
  await expect(streamerMode(streamer, "on")).toBeVisible({ timeout: 15_000 })

  // A device that never read the settings hides the code rather than show it
  await streamer.evaluate(() => localStorage.removeItem("userSettings"))
  await streamer.reload()
  await openMenu(streamer)
  await expect(streamerMode(streamer, "on")).toBeVisible({ timeout: 15_000 })
  await streamer.context().close()
})

test("/logout signs the player out and ends on the login page", async ({ browser }) => {
  const page: Page = await playerPage(browser, ALICE)
  await page.goto("/logout")
  await page.waitForURL("**/login", { timeout: 15_000 })
  await expect(phoneLink(page)).toBeVisible()

  // Signed out for good
  await page.goto("/")
  await expect(page.getByText("From 5 to 10 players")).toBeVisible()
  await expect(homeNickname(page)).toHaveCount(0)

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
  await visitor.waitForURL((url) => url.pathname === "/login", { timeout: 15_000 })
  await visitor.context().close()
})

test("a player without a nickname is asked for one on /createGame, and no game is created yet", async ({
  browser,
}) => {
  const newcomer: Page = await playerPage(browser, NEWCOMER)
  await newcomer.goto("/createGame")
  await newcomer.getByText("Choose a nickname").waitFor()
  // Long enough for a call to arrive
  await sleep(1500)
  expect((await apiCalls()).filter((call) => call.endpoint === "newGame")).toEqual([])
  await expect(newcomer.getByText("Creating game...")).toHaveCount(0)
  await newcomer.context().close()
})

test("a newcomer who saves a nickname on /createGame gets one game, and can retry a failed save", async ({
  browser,
}) => {
  const user: TestUser = { uid: "newcomer-create-uid", phoneNumber: "+15550000011" }
  await createUsers([user])
  const game: Record<string, unknown> = gameInProgress({
    ownerId: user.uid,
    players: [{ id: user.uid, name: "dana" }],
    connected: { [user.uid]: false },
    status: "waiting",
    subStatus: null,
    currentSession: null,
    startedAt: null,
  })
  await db("PUT", `ongoingGames/${NEW_GAME_CODE}`, game)
  const newcomer: Page = await playerPage(browser, user)
  await newcomer.goto("/createGame")
  const nickname: Locator = newcomer.getByLabel("Your nickname")
  await nickname.fill("Dana")
  await expect(nickname).toHaveValue("dana")

  // No connection: the field comes back with what was typed, and no game is created
  await newcomer.route(SAVE_PROFILE, (route) => route.abort())
  await playfulButton(newcomer, "Save").click()
  await expect(newcomer.getByText("Error: Couldn't save your nickname.")).toBeVisible()
  await expect(nickname).toBeEnabled()
  await expect(nickname).toHaveValue("dana")
  expect(await callsTo("newGame")).toBe(0)

  // Gone if the page reloads
  await setMarker(newcomer)
  await newcomer.unroute(SAVE_PROFILE)
  await playfulButton(newcomer, "Save").click()
  await newcomer.waitForURL("**/waitingRoom")
  await expect(newcomer.getByText("Choose a nickname")).toHaveCount(0)
  // Long enough for a second call to arrive
  await sleep(1500)
  expect(await callsTo("newGame")).toBe(1)
  expect(new URL(newcomer.url()).pathname).toBe("/waitingRoom")
  expect(await hasMarker(newcomer)).toBe(true)
  await newcomer.context().close()
})

test("the home page shows the nickname chosen in the newcomers' window, and unlocks its field when a save fails", async ({
  browser,
}) => {
  const user: TestUser = { uid: "newcomer-home-uid", phoneNumber: "+15550000012" }
  await createUsers([user])
  const page: Page = await playerPage(browser, user)
  const newcomersWindow: Locator = phaseWindow(page, "Choose a nickname")
  await newcomersWindow.getByLabel("Your nickname").fill("erin")
  await playfulButton(newcomersWindow, "Save").click()
  await expect(newcomersWindow).toHaveCount(0)
  await expectNickname(page, "erin")

  const nickname: Locator = await openNickname(page)
  await expect(nickname).toHaveValue("erin")
  const save: Locator = saveNickname(page)
  await nickname.fill("frank")
  await page.route(SAVE_PROFILE, (route) => route.abort())
  await save.click()
  await expect(page.getByRole("alert")).toHaveText(/^Error: Couldn't save your nickname/)
  await expect(nickname).toBeEnabled()
  await expect(nickname).toHaveValue("frank")

  await page.unroute(SAVE_PROFILE)
  await save.click()
  await expect(page.getByRole("alert")).toHaveCount(0)
  if (isNewLook) await expect(nickname).toHaveCount(0)
  else await expect(nickname).toBeEnabled()
  await page.reload()
  await expectNickname(page, "frank")
  await page.context().close()
})

test("a nickname can be typed in any language, also with a keyboard that puts characters together", async ({
  browser,
}) => {
  const user: TestUser = { uid: "newcomer-language-uid", phoneNumber: "+15550000013" }
  await createUsers([user])
  const page: Page = await playerPage(browser, user)
  const newcomersWindow: Locator = phaseWindow(page, "Choose a nickname")
  await expect(newcomersWindow.getByText("2 to 10 letters or digits")).toBeVisible()
  const newName: Locator = newcomersWindow.getByLabel("Your nickname")
  await newName.pressSequentially("Zoé 2! 😎")
  await expect(newName).toHaveValue("zoé2")

  // Chinese typed as Latin letters: they stay as typed until they become Chinese characters
  await newName.fill("")
  const keyboard: CDPSession = await page.context().newCDPSession(page)
  const compose: (text: string) => Promise<unknown> = (text) =>
    keyboard.send("Input.imeSetComposition", {
      text,
      selectionStart: text.length,
      selectionEnd: text.length,
    })
  await compose("li xiao'long")
  await expect(newName).toHaveValue("li xiao'long")
  await keyboard.send("Input.insertText", { text: "李小龙" })
  await expect(newName).toHaveValue("李小龙")

  // What is left when it ends is cleaned
  await compose("A-1")
  await expect(newName).toHaveValue("李小龙A-1")
  await keyboard.send("Input.insertText", { text: "A-1" })
  await expect(newName).toHaveValue("李小龙a1")
  await playfulButton(newcomersWindow, "Save").click()
  await expect(newcomersWindow).toHaveCount(0)

  await expectNickname(page, "李小龙a1")
  const nickname: Locator = await openNickname(page)
  await nickname.fill("")
  await compose("علي 5")
  await expect(nickname).toHaveValue("علي 5")
  // Saved while it is still being typed, as on a phone
  await saveNickname(page).click()
  if (isNewLook) await expect(nickname).toHaveCount(0)
  await expectNickname(page, "علي5")
  await page.reload()
  await expectNickname(page, "علي5")
  await page.context().close()
})

test("a player whose nickname disappears during a game can still vote, and is asked for one at home", async ({
  browser,
}) => {
  const user: TestUser = { uid: "nameless-uid", name: "vera", phoneNumber: "+15550000014" }
  await createUsers([user])
  const code: string = "700039"
  const game: any = gameInProgress({
    subStatus: "election_voting",
    currentSession: { presidentId: "carol", chancellorId: "dave" },
  })
  game.players[1] = { ...game.players[1], id: user.uid, name: user.name }
  await db("PUT", `ongoingGames/${code}`, game)
  const page: Page = await playerPage(browser, user)
  await updateUser(user, { deleteAttribute: ["DISPLAY_NAME"] })
  const nicknameWindow: Locator = phaseWindow(page, "Choose a nickname")

  await enterGame(page, code, "/gameplay")
  await expect(board(page)).toHaveText(/^Liberal policies 0 of 5/)
  await ballotToPick(page, "ja").click()
  await playfulButton(page, "Vote").click()
  await until(async () => (await callsTo("action")) === 1, "the vote")
  await expect(nicknameWindow).toHaveCount(0)

  await page.goto("/")
  await expect(nicknameWindow).toBeVisible()
  await page.context().close()
})

test("with enough players, the waiting room says who can start the game", async () => {
  test.skip(!isNewLook, "The new look's own text")
  const code: string = "700038"
  const ids: string[] = [ALICE.uid, "p1", "p2", "p3", "p4"]
  const names: string[] = ["alice", "rim", "saba", "dali", "vivi"]
  const lobby: (count: number) => Record<string, unknown> = (count) =>
    gameInProgress({
      ownerId: "p1",
      players: names.slice(0, count).map((name, index) => ({ id: ids[index], name })),
      connected: Object.fromEntries(ids.slice(0, count).map((id) => [id, true])),
      status: "waiting",
      subStatus: null,
      currentSession: null,
      startedAt: null,
    })
  await db("PUT", `ongoingGames/${code}`, lobby(4))
  await enterGame(alice, code, "/waitingRoom")
  await expect(alice.getByText("Waiting for others to join...")).toBeVisible()
  await expect(alice.getByText("Min. required: 5/10 players")).toBeVisible()

  await db("PUT", `ongoingGames/${code}`, lobby(5))
  await expect(alice.getByText("Waiting for rim...")).toBeVisible()
  await expect(alice.getByText("rim created this game and only they can start it.")).toBeVisible()
  await expect(alice.getByText("Waiting for others to join...")).toHaveCount(0)
})

test("wide nicknames don't cover each other on a phone", async ({ browser }) => {
  const names: string[] = [
    "wwwwwwwwww",
    "李小龙李小龙李小龙李",
    "mmmmmmmmmm",
    "さくらさくらさくらさ",
    "владислава",
  ]
  const code: string = "700037"
  const ids: string[] = [ALICE.uid, "p1", "p2", "p3", "p4"]
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      players: names.map((name, index) => ({ id: ids[index], name })),
      connected: Object.fromEntries(ids.map((id) => [id, true])),
      status: "waiting",
      subStatus: null,
      currentSession: null,
      startedAt: null,
    }),
  )
  const context: BrowserContext = await browser.newContext({
    viewport: { width: 360, height: 740 },
  })
  const phone: Page = await context.newPage()
  await signIn(phone, ALICE)
  await enterGame(phone, code, "/waitingRoom")

  await expect(async () => {
    let end: number = 0
    const twoLines: number = 32
    for (const name of names) {
      const place: Locator = phone.getByText(name, { exact: true })
      const box: { x: number; width: number; height: number } | null = await place.boundingBox()
      expect(box?.x).toBeGreaterThanOrEqual(end)
      end = (box?.x ?? 0) + (box?.width ?? 0)
      expect(box?.height).toBeLessThanOrEqual(twoLines)
      // Nothing sticks out of it either
      expect(await place.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0)
    }
    expect(end).toBeLessThanOrEqual(360)
    // An ordinary long name only gets smaller
    const lastName: Locator = phone.getByText("владислава", { exact: true })
    expect(await lastName.evaluate((node) => getComputedStyle(node).whiteSpace)).toBe("nowrap")
  }).toPass({ timeout: 10_000 })
  await context.close()
})

test("opening /createGame during a game goes back to that game", async () => {
  const code: string = "700036"
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  await enterGame(alice, code, "/createGame")
  await alice.waitForURL("**/gameplay")
  expect(await callsTo("newGame")).toBe(0)
})

test("in streamer mode, the code to join a game isn't shown while it is typed", async () => {
  await alice.evaluate(() => localStorage.removeItem("gameCode"))
  await alice.goto("/joinGame")
  await pinBoxes(alice).first().click()
  await alice.keyboard.type("1234")
  // The new look draws the digits over one invisible field. The old one has a field for each
  const boxes: Locator = alice.locator(isNewLook ? ".boxes" : ".masked")
  if (isNewLook) await expect(boxes).toHaveText(/1\s*2\s*3\s*4/)
  else await expect(boxes).toHaveCount(0)

  await db("PUT", `users/${ALICE.uid}/settings`, { streamerMode: true })
  await alice.reload()
  await pinBoxes(alice).first().click()
  await alice.keyboard.type("123456")
  if (isNewLook) {
    await expect(boxes).toHaveText(/^\s*(•\s*){6}$/)
  } else {
    await expect(boxes).toHaveCount(6)
    for (const box of await boxes.all())
      await expect(box).toHaveCSS("-webkit-text-security", "disc")
  }
  // What is sent is still the code
  await failApi("joinGame", 404, "GAME_NOT_FOUND")
  await playfulButton(alice, "Join").first().click()
  await expect(alice.getByText(/^Error: /)).toBeVisible()
  expect(await callsTo("joinGame")).toBe(1)
})

test("Enter in the join form joins once, and doesn't open the page again", async () => {
  await alice.evaluate(() => localStorage.removeItem("gameCode"))
  await failApi("joinGame", 404, "GAME_NOT_FOUND")
  await alice.goto("/joinGame")
  await pinBoxes(alice).first().click()
  await alice.keyboard.type("123456")
  const navigations: () => Promise<number> = await countNavigations(alice)
  await alice.keyboard.press("Enter")
  await expect(alice.getByText(/^Error: /)).toBeVisible()
  expect(await callsTo("joinGame")).toBe(1)
  expect(await navigations()).toBe(0)
})

test("Enter in the login form asks for one code, and doesn't open the page again", async ({
  browser,
}) => {
  const visitor: Page = await (await browser.newContext()).newPage()
  let codesAsked: number = 0
  visitor.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("sendVerificationCode")) codesAsked++
  })
  await visitor.goto("/login")
  await phoneLink(visitor).click()
  const phoneNumber: Locator = visitor.locator('input[type="tel"]')
  const send: Locator = visitor.getByRole("button", { name: "Send OTP" })

  // A refused number leaves the button enabled, so the browser does submit the form
  await phoneNumber.fill("123")
  await expect(send).toBeEnabled()
  const navigations: () => Promise<number> = await countNavigations(visitor)
  await phoneNumber.press("Enter")
  await expect(visitor.getByText("You must specify the country code")).toBeVisible()
  expect(await navigations()).toBe(0)

  await phoneNumber.fill(BOB.phoneNumber)
  await expect(send).toBeEnabled()
  await phoneNumber.press("Enter")
  await pinBoxes(visitor).first().waitFor()
  expect(codesAsked).toBe(1)
  expect(await navigations()).toBe(0)
  await visitor.context().close()
})

test("a wrong sign-in code says so, and the right one then signs in", async ({ browser }) => {
  const visitor: Page = await (await browser.newContext()).newPage()
  const code: string = await requestSmsCode(visitor, BOB)
  const signInButton: Locator = playfulButton(visitor, "Sign in")
  const lastDigit: string = code.slice(-1)
  await pinBoxes(visitor).first().click()
  await visitor.keyboard.type(code.slice(0, -1) + (lastDigit === "0" ? "1" : "0"))
  await signInButton.click()
  await expect(visitor.getByText("Error: Invalid OTP")).toBeVisible()

  await pinBoxes(visitor).last().click()
  await visitor.keyboard.press("Backspace")
  await visitor.keyboard.type(lastDigit)
  await signInButton.click()
  await visitor.waitForURL((url) => url.pathname !== "/login")
  await visitor.context().close()
})

test("refreshing the public games shows a new one and keeps the typed code", async () => {
  await alice.evaluate(() => localStorage.removeItem("gameCode"))
  await alice.goto("/joinGame")
  // The old look says how many games there are, the new one shows them on tickets
  await expect(
    alice.getByText(isNewLook ? "No one's playing right now" : "Join & play (0)"),
  ).toBeVisible()
  await pinBoxes(alice).first().click()
  await alice.keyboard.type("123")
  await setMarker(alice)

  await setPublicGames([{ ...aGame("700037"), visibility: "public", status: "waiting" }])
  await alice.getByRole("button", { name: "Refresh" }).first().click()
  await expect(
    isNewLook ? alice.getByRole("img", { name: "700037" }) : alice.getByText("Join & play (1)"),
  ).toBeVisible()
  const typed: string[] = await pinBoxes(alice).evaluateAll((boxes) =>
    boxes.map((box) => (box as HTMLInputElement).value),
  )
  expect(typed.join("")).toBe("123")
  expect(await hasMarker(alice)).toBe(true)
})

test("Game history says Rejoin for a game being played, and View for the others", async () => {
  await setGamesForSelf([
    aGame("700091"),
    { ...aGame("700092"), status: "gameEnded", subStatus: "gameEnded_liberal" },
    { ...aGame("700093"), status: "waiting", subStatus: undefined },
  ])
  await alice.goto("/history")
  const rows: Locator = isNewLook ? alice.getByRole("listitem") : alice.locator("tbody tr")
  await expect(rows).toHaveCount(3)
  // By their state, not their place in the list
  for (const [state, action, other] of [
    ["ongoing", "Rejoin", "View"],
    ["liberal win", "View", "Rejoin"],
    ["not started", "View", "Rejoin"],
  ]) {
    const row: Locator = rows.filter({ hasText: new RegExp(state, "i") })
    await expect(row.getByRole("button", { name: action })).toBeVisible()
    await expect(row.getByRole("button", { name: other })).toHaveCount(0)
  }
})

test("an archived game opens from Game history, but its code can't be copied", async () => {
  const code: string = "700038"
  await db("PUT", `ongoingGames/${code}`, {
    ...gameInProgress(),
    createdAt: 1_700_000_000_000,
    status: "gameEnded",
    subStatus: "gameEnded_liberal",
  })
  await archiveGame(code)
  await setGamesForSelf([
    { ...aGame(code), createdAt: 1_700_000_000_000, archived: true },
    aGame("700039"),
  ])
  await alice.goto("/history")
  const rows: Locator = isNewLook ? alice.getByRole("listitem") : alice.locator("tbody tr")
  await expect(rows).toHaveCount(2)
  await expect(rows.nth(1).getByRole("button", { name: "Rejoin" })).toBeVisible()
  await expect(rows.nth(1).getByRole("button", { name: "Copy the code" })).toBeVisible()
  // Neither in the desktop layout nor in the phone's, which are both in the page
  await expect(rows.nth(0).getByRole("button", { name: "Copy the code" })).toHaveCount(0)
  // Its result is unknown: it was put away before it ended
  await expect(rows.nth(0)).toContainText("never finished")

  await rows.nth(0).getByRole("button", { name: "View" }).click()
  await alice.waitForURL("**/history/*")
  await expect(endScreen(alice)).toBeVisible()
  await alice.getByRole("button", { name: "Back" }).last().click()
  await alice.waitForURL("**/history")
})
