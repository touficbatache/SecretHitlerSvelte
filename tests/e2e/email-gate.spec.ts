import { type Browser, expect, type Locator, type Page, type Route, test } from "@playwright/test"

import { NEW_GAME_CODE, NEXT_GAME_CODE } from "./fake-api"
import {
  ALICE,
  apiCalls,
  createUsers,
  db,
  emailOf,
  enterGame,
  expectFitsSmallPhones,
  failApi,
  gameInProgress,
  latestEmailLink,
  openVerificationLink,
  PASSWORD,
  pinBoxes,
  playfulButton,
  resetApi,
  sendSmsCode,
  setGamesForSelf,
  signIn,
  sleep,
  type TestUser,
  until,
  updateUser,
} from "./helpers"

/*
 * Players who signed up with their phone add an email and verify it before they can start a game.
 * A game that has started is never interrupted for that.
 */

const HOUR_MS: number = 60 * 60 * 1000

let userCount: number = 0

/** A new player who only has a phone number. */
async function createPhoneUser(name?: string): Promise<TestUser> {
  // After a failed test, Playwright goes on in another worker, which counts from 1 again
  const worker: number = test.info().workerIndex + 1
  const id: number = ++userCount
  const user: TestUser = {
    uid: `phone-only-${worker}-${id}-uid`,
    name,
    phoneNumber: `+1555${String(worker).padStart(4, "0")}${String(id).padStart(3, "0")}`,
    phoneOnly: true,
  }
  await createUsers([user])
  return user
}

async function newPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage()
}

const screen: (page: Page, title: string) => Locator = (page, title) =>
  page.getByRole("heading", { level: 1, name: title, exact: true })

const nickname: (page: Page) => Locator = (page) => page.locator("#nickname")

async function typeEmail(page: Page, email: string): Promise<void> {
  await page.getByLabel("Email", { exact: true }).fill(email)
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD)
  await playfulButton(page, "Continue").click()
}

/** From "Add your email" to the page underneath. */
async function addVerifiedEmail(page: Page, email: string): Promise<void> {
  await screen(page, "Add your email").waitFor()
  await typeEmail(page, email)
  await screen(page, "Verify your email").waitFor()
  await openVerificationLink(email)
  await playfulButton(page, "I've verified my email").click()
  await screen(page, "Email verified").waitFor()
  await playfulButton(page, "Continue").click()
}

/** The calls to these endpoints since the last reset, after the time for one too many to arrive. */
async function callsTo(...endpoints: string[]): Promise<{ endpoint: string; code: unknown }[]> {
  await sleep(1500)
  return (await apiCalls())
    .filter((call) => endpoints.includes(call.endpoint))
    .map((call) => ({ endpoint: call.endpoint, code: call.body.code }))
}

/** A game this player is in, in place of alice. */
function gameOf(user: TestUser, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const game: any = gameInProgress(overrides)
  game.players[0] = { ...game.players[0], id: user.uid, name: user.name }
  game.connected = { [user.uid]: false, carol: true, dave: true, eve: true }
  return game
}

const lobbyOf: (user: TestUser) => Record<string, unknown> = (user) =>
  gameOf(user, {
    ownerId: "carol",
    status: "waiting",
    subStatus: null,
    currentSession: null,
    startedAt: null,
  })

const listedGame: (code: string, startedAt: number) => Record<string, unknown> = (
  code,
  startedAt,
) => ({
  code,
  createdAt: startedAt,
  startedAt,
  playerCount: 5,
  visibility: "private",
  status: "election",
  subStatus: "election_presidentChoosingChancellor",
})

const path: (page: Page) => string = (page) => new URL(page.url()).pathname

test.beforeEach(async () => {
  await resetApi()
})

test("a phone-only player is asked for an email wherever a game starts, and none starts", async ({
  browser,
}) => {
  const user: TestUser = await createPhoneUser("hana")
  const page: Page = await newPage(browser)
  // Right after signing in, without a reload
  await signIn(page, user)
  await expect(screen(page, "Add your email")).toBeFocused()
  await expect(nickname(page)).toHaveCount(0)

  await page.evaluate(() => localStorage.setItem("gameCode", "700100"))
  for (const route of ["/", "/createGame", "/joinGame", "/join/700101", "/playAgain"]) {
    await page.goto(route)
    await screen(page, "Add your email").waitFor()
    expect(path(page)).toBe(route)
  }
  expect(await callsTo("newGame", "joinGame", "playAgain")).toEqual([])
  await page.context().close()
})

test("nothing is asked in a game, to watch one or to read the history", async ({ browser }) => {
  const user: TestUser = await createPhoneUser("ivan")
  const page: Page = await newPage(browser)
  await signIn(page, user)
  const code: string = "700102"

  await db("PUT", `ongoingGames/${code}`, lobbyOf(user))
  await enterGame(page, code, "/waitingRoom")
  await page.getByText("Waiting for others to join...").waitFor()
  await expect(screen(page, "Add your email")).toHaveCount(0)

  await db("PUT", `ongoingGames/${code}`, gameOf(user, { status: "settingUp", subStatus: null }))
  await page.waitForURL("**/intro")
  await expect(screen(page, "Add your email")).toHaveCount(0)

  await db("PUT", `ongoingGames/${code}`, gameOf(user, { visibility: "public" }))
  await page.waitForURL("**/gameplay")
  await page.locator("[data-rev]").waitFor({ state: "attached" })
  await expect(screen(page, "Add your email")).toHaveCount(0)

  // From the home page, the way back to it
  await page.goto("/")
  await screen(page, "Add your email").waitFor()
  await playfulButton(page, "Back to your game").click()
  await page.waitForURL("**/gameplay")
  await page.locator("[data-rev]").waitFor({ state: "attached" })

  await page.goto("/")
  await page.getByRole("button", { name: "Game history" }).click()
  await page.getByText("You haven't played any games yet.").waitFor()
  await page.goBack()
  await screen(page, "Add your email").waitFor()

  await page.goto(`/watch/${code}`)
  await page.locator("[data-rev]").waitFor({ state: "attached" })
  await expect(screen(page, "Add your email")).toHaveCount(0)
  await page.context().close()
})

test("adding an email keeps the account, its nickname, settings and game, and signs in later", async ({
  browser,
}) => {
  const user: TestUser = await createPhoneUser("jade")
  await db("PUT", `users/${user.uid}/settings`, { streamerMode: true })
  const page: Page = await newPage(browser)
  await signIn(page, user)
  await page.evaluate(() => localStorage.setItem("gameCode", "700103"))

  await typeEmail(page, "not an email")
  await expect(page.getByRole("alert")).toHaveText("Error: Enter a valid email.")
  await page.getByLabel("Password", { exact: true }).fill("12345")
  await page.getByLabel("Email", { exact: true }).fill(emailOf(user))
  await playfulButton(page, "Continue").click()
  await expect(page.getByRole("alert")).toHaveText("Error: Choose a longer password.")

  await typeEmail(page, emailOf(user))
  await expect(screen(page, "Verify your email")).toBeFocused()
  await expect(page.getByText(`We sent a link to ${emailOf(user)}.`)).toBeVisible()
  await playfulButton(page, "I've verified my email").click()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Not verified yet. Open the link in the email first.",
  )

  // Back from their emails, the player doesn't have to tap anything
  await openVerificationLink(emailOf(user))
  await page.evaluate(() => window.dispatchEvent(new Event("focus")))
  await expect(screen(page, "Email verified")).toBeFocused()
  await expect(page.getByText(`From now on, sign in with ${emailOf(user)}.`)).toBeVisible()
  // The app's data has reloaded by then, which must not close this screen
  await sleep(1000)
  await playfulButton(page, "Continue").click()
  await expect(nickname(page)).toHaveValue("jade")
  expect(await page.evaluate(() => localStorage.getItem("gameCode"))).toBe("700103")

  // Shown once
  await page.reload()
  await expect(nickname(page)).toHaveValue("jade")

  // On another device, with the email: the same account
  const other: Page = await newPage(browser)
  await other.goto("/login")
  await playfulButton(other, "Continue with email").click()
  await other.getByLabel("Email", { exact: true }).fill(emailOf(user))
  await other.getByLabel("Password", { exact: true }).fill(PASSWORD)
  await playfulButton(other, "Sign in").click()
  await expect(nickname(other)).toHaveValue("jade")
  await other.getByRole("button", { name: "Menu" }).click()
  await expect(other.getByRole("button", { name: "Streamer mode: on" })).toBeVisible()
  await other.goto("/createGame")
  await expect
    .poll(async () => (await apiCalls()).find((call) => call.endpoint === "newGame")?.uid)
    .toBe(user.uid)
  await other.context().close()
  await page.context().close()
})

test("an email verified while the app was closed is still shown once", async ({ browser }) => {
  const user: TestUser = await createPhoneUser("kofi")
  const page: Page = await newPage(browser)
  await signIn(page, user)
  await typeEmail(page, emailOf(user))
  await screen(page, "Verify your email").waitFor()
  await page.goto("about:blank")
  await openVerificationLink(emailOf(user))

  await page.goto("/")
  await screen(page, "Email verified").waitFor()
  await playfulButton(page, "Continue").click()
  await expect(nickname(page)).toHaveValue("kofi")
  await page.goto("/")
  await expect(nickname(page)).toHaveValue("kofi")
  await page.context().close()
})

test("a join link opened signed out joins once the email is verified and a nickname chosen", async ({
  browser,
}) => {
  const user: TestUser = await createPhoneUser()
  const code: string = "700104"
  await db("PUT", `ongoingGames/${code}`, lobbyOf({ ...user, name: "lena" }))
  const page: Page = await newPage(browser)
  await signIn(page, user, `/join/${code}`)
  await screen(page, "Add your email").waitFor()
  // One question at a time
  await expect(page.getByText("Choose a nickname")).toHaveCount(0)
  await addVerifiedEmail(page, emailOf(user))
  await page.getByText("Choose a nickname").waitFor()
  expect(await callsTo("joinGame")).toEqual([])

  await page.getByLabel("Your nickname").fill("lena")
  await playfulButton(page, "Save").click()
  await page.getByText("Waiting for others to join...").waitFor()
  expect(await callsTo("joinGame")).toEqual([{ endpoint: "joinGame", code }])
  expect(path(page)).toBe("/waitingRoom")
  await page.context().close()
})

test("a taken or mistyped email can be replaced, and the link sent again", async ({ browser }) => {
  test.setTimeout(120_000)
  const user: TestUser = await createPhoneUser("mina")
  const page: Page = await newPage(browser)
  await signIn(page, user)
  await typeEmail(page, emailOf(ALICE))
  await expect(page.getByRole("alert")).toHaveText(
    "Error: This email already has an account. Use another one.",
  )

  const mistyped: string = `typo-${emailOf(user)}`
  await typeEmail(page, mistyped)
  const sendAgain: Locator = playfulButton(page, "Send again")
  await expect(sendAgain).toBeDisabled()
  await expect(page.getByText("Sent. You can send another in 30 seconds.")).toBeVisible()
  const firstLink: string | undefined = await latestEmailLink(mistyped, "VERIFY_EMAIL")
  await expect(sendAgain).toBeEnabled({ timeout: 35_000 })
  await sendAgain.click()
  await until(
    async () => (await latestEmailLink(mistyped, "VERIFY_EMAIL")) !== firstLink,
    "another link",
  )

  await playfulButton(page, "Use another email").click()
  await expect(screen(page, "Add your email")).toBeFocused()
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(mistyped)
  // It's really gone: a reload asks for an email again
  await page.reload()
  await addVerifiedEmail(page, emailOf(user))
  await expect(nickname(page)).toHaveValue("mina")
  await page.context().close()
})

test("a link that couldn't be sent can be asked for again", async ({ browser }) => {
  const user: TestUser = await createPhoneUser("nora")
  const page: Page = await newPage(browser)
  await signIn(page, user)
  await page.route(
    "**/accounts:sendOobCode*",
    (route: Route) => route.fulfill(authError("TOO_MANY_ATTEMPTS_TRY_LATER")),
    { times: 1 },
  )
  await typeEmail(page, emailOf(user))
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Too many tries. Wait a little and try again.",
  )
  await expect(page.getByText("We sent a link")).toHaveCount(0)
  // Nor does the app claim it was sent later on
  await page.reload()
  await page.getByText("If you didn't get one").waitFor()
  await playfulButton(page, "Send again").click()
  await expect(page.getByText(`We sent a link to ${emailOf(user)}.`)).toBeVisible()
  await page.reload()
  await expect(page.getByText(`We sent a link to ${emailOf(user)}.`)).toBeVisible()
  await page.context().close()
})

test("an app closed before the link is sent doesn't say that it was", async ({ browser }) => {
  const user: TestUser = await createPhoneUser("wade")
  const page: Page = await newPage(browser)
  await signIn(page, user)
  await failApi("finishMerge", 500, undefined, { delayMs: 10_000 })
  await typeEmail(page, emailOf(user))
  await until(
    async () => (await apiCalls()).some((call) => call.endpoint === "finishMerge"),
    "the email to be added",
  )
  await page.reload()
  await page.getByText("If you didn't get one").waitFor()
  expect(await latestEmailLink(emailOf(user), "VERIFY_EMAIL")).toBeUndefined()
  await page.context().close()
})

for (const isSessionOver of [false, true]) {
  test(`when the answer to adding the email is lost, the link and the nickname aren't${
    isSessionOver ? ", even if Firebase ends the session" : ""
  }`, async ({ browser }) => {
    const user: TestUser = await createPhoneUser(isSessionOver ? "xena" : "yuri")
    const page: Page = await newPage(browser)
    await signIn(page, user)
    await page.route(
      "**/accounts:signUp*",
      async (route: Route) => {
        await route.fetch()
        await route.abort()
      },
      { times: 1 },
    )
    // The emulator ends the sessions that started before the second in which an email is added
    await sleep(1100)
    await typeEmail(page, emailOf(user))
    await expect(page.getByRole("alert")).toHaveText(
      "Error: Couldn't connect. Check your connection.",
    )
    if (!isSessionOver) await updateUser(user, { validSince: "0" })

    await playfulButton(page, "Continue").click()
    if (isSessionOver) {
      await page.waitForURL("**/login")
      await signIn(page, user)
      await page.getByText("If you didn't get one").waitFor()
      await playfulButton(page, "Send again").click()
    }
    await expect(page.getByText(`We sent a link to ${emailOf(user)}.`)).toBeVisible()
    await openVerificationLink(emailOf(user))
    await playfulButton(page, "I've verified my email").click()
    await screen(page, "Email verified").waitFor()
    await playfulButton(page, "Continue").click()
    await expect(nickname(page)).toHaveValue(user.name as string)
    await page.context().close()
  })
}

test("an email added in another tab is noticed, and so is a nickname changed elsewhere", async ({
  browser,
}) => {
  const user: TestUser = await createPhoneUser("zoe")
  const page: Page = await newPage(browser)
  await signIn(page, user)
  const other: Page = await page.context().newPage()
  await other.goto("/")
  await screen(other, "Add your email").waitFor()

  await updateUser(user, { displayName: "zelda" })
  await addVerifiedEmail(page, emailOf(user))
  await expect(nickname(page)).toHaveValue("zelda")

  await other.evaluate(() => window.dispatchEvent(new Event("focus")))
  await screen(other, "Email verified").waitFor()
  await expect(other.getByText(`From now on, sign in with ${emailOf(user)}.`)).toBeVisible()
  await page.context().close()
})

/** Firebase's answer when it refuses, in its own shape. */
function authError(message: string): Parameters<Route["fulfill"]>[0] {
  return { status: 400, json: { error: { code: 400, message } } }
}

test("a player in a game on another device is warned first, and can go back to it", async ({
  browser,
}) => {
  const user: TestUser = await createPhoneUser("omar")
  const code: string = "700105"
  await db("PUT", `ongoingGames/${code}`, gameOf(user))
  await setGamesForSelf([listedGame(code, Date.now() - HOUR_MS)])
  const page: Page = await newPage(browser)
  await signIn(page, user)
  await typeEmail(page, emailOf(user))
  await expect(screen(page, "You're in a game")).toBeFocused()

  await failApi("joinGame", 500, undefined, { times: 1 })
  await playfulButton(page, "Back to your game").click()
  await expect(page.getByRole("alert")).toBeVisible()
  await failApi("joinGame", 409, "ALREADY_IN_GAME", { times: 1 })
  await playfulButton(page, "Back to your game").click()
  await page.waitForURL("**/gameplay")
  await page.locator("[data-rev]").waitFor({ state: "attached" })

  // Nothing was added meanwhile. This time, the game doesn't matter any more.
  await page.goto("/")
  await typeEmail(page, emailOf(user))
  await screen(page, "You're in a game").waitFor()
  await page.getByRole("button", { name: "I'm not playing it any more" }).click()
  await screen(page, "Verify your email").waitFor()
  await page.context().close()
})

test("a game started two days ago doesn't stop anyone, nor does a server that can't tell", async ({
  browser,
}) => {
  const user: TestUser = await createPhoneUser("pia")
  await setGamesForSelf([listedGame("700106", Date.now() - 48 * HOUR_MS)])
  const page: Page = await newPage(browser)
  await signIn(page, user)
  await typeEmail(page, emailOf(user))
  await screen(page, "Verify your email").waitFor()

  await failApi("getGamesForSelf", 500)
  await playfulButton(page, "Use another email").click()
  await expect(page.getByRole("alert")).toContainText("Couldn't check whether you're in a game.")
  await playfulButton(page, "Use another email").click()
  await screen(page, "Add your email").waitFor()
  await page.context().close()
})

test("when Firebase wants a recent sign-in, a code by SMS is enough and the email is added", async ({
  browser,
}) => {
  const user: TestUser = await createPhoneUser("quin")
  const page: Page = await newPage(browser)
  await signIn(page, user)
  const refuseOnce: () => Promise<void> = () =>
    page.route(
      "**/accounts:signUp*",
      (route: Route) => route.fulfill(authError("CREDENTIAL_TOO_OLD_LOGIN_AGAIN")),
      { times: 1 },
    )
  await refuseOnce()
  await typeEmail(page, emailOf(user))
  await expect(screen(page, "Confirm it's you")).toBeFocused()
  await expectFitsSmallPhones(page, playfulButton(page, "Back"))

  // Going back keeps what was typed
  await playfulButton(page, "Back").click()
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(emailOf(user))
  await refuseOnce()
  await playfulButton(page, "Continue").click()
  await screen(page, "Confirm it's you").waitFor()

  const confirm: () => Promise<void> = async () => {
    const code: string = await sendSmsCode(page, user)
    await pinBoxes(page).first().click()
    await page.keyboard.type(code)
    await playfulButton(page, "Confirm").click()
  }
  // Going back while the code is being checked cancels too
  await page.route(
    "**/accounts:signInWithPhoneNumber*",
    async (route: Route) => {
      await sleep(1500)
      await route.continue()
    },
    { times: 1 },
  )
  const confirmed: Promise<unknown> = page.waitForResponse("**/accounts:signInWithPhoneNumber*")
  await confirm()
  await playfulButton(page, "Back").click()
  await confirmed
  await sleep(1500)
  await expect(screen(page, "Add your email")).toBeVisible()

  await refuseOnce()
  await playfulButton(page, "Continue").click()
  await screen(page, "Confirm it's you").waitFor()
  await confirm()
  await screen(page, "Verify your email").waitFor()
  await expect(page.getByText(`We sent a link to ${emailOf(user)}.`)).toBeVisible()
  await page.context().close()
})

test("an email verified by finishing a merge needs no link", async ({ browser }) => {
  const user: TestUser = await createPhoneUser("rosa")
  const page: Page = await newPage(browser)
  await signIn(page, user)
  await page.route("**/finishMerge", async (route) => {
    if (route.request().method() === "POST") await updateUser(user, { emailVerified: true })
    await route.fulfill({
      json: { emailVerified: true },
      headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" },
    })
  })
  await typeEmail(page, emailOf(user))
  await screen(page, "Email verified").waitFor()
  expect(await latestEmailLink(emailOf(user), "VERIFY_EMAIL")).toBeUndefined()
  await playfulButton(page, "Continue").click()
  await expect(nickname(page)).toHaveValue("rosa")
  await page.context().close()
})

const finishedGame: (user: TestUser) => Record<string, unknown> = (user) =>
  gameOf(user, {
    status: "gameEnded",
    subStatus: "gameEnded_liberal",
    currentSession: null,
    policies: { drawPile: "liberal,fascist", board: { liberal: 5, fascist: 2 } },
  })

for (const reloads of [false, true]) {
  test(`playing again asks for the email, then opens the next game${
    reloads ? ", also after a reload" : ""
  }`, async ({ browser }) => {
    const user: TestUser = await createPhoneUser("saul")
    const code: string = reloads ? "700107" : "700108"
    await db("PUT", `ongoingGames/${code}`, finishedGame(user))
    await db("PUT", `ongoingGames/${NEXT_GAME_CODE}`, lobbyOf(user))
    const page: Page = await newPage(browser)
    await signIn(page, user)
    await enterGame(page, code, "/gameplay")
    await playfulButton(page, "Play again").click()
    await screen(page, "Add your email").waitFor()
    expect(path(page)).toBe("/playAgain")
    if (reloads) await page.reload()
    expect(await callsTo("playAgain")).toEqual([])

    await addVerifiedEmail(page, emailOf(user))
    await page.waitForURL("**/waitingRoom")
    expect(await callsTo("playAgain", "joinGame")).toEqual([
      { endpoint: "playAgain", code },
      { endpoint: "joinGame", code: NEXT_GAME_CODE },
    ])
    await page.context().close()
  })
}

test("when the server says the email is missing, playing again asks for it", async ({
  browser,
}) => {
  // The app was opened before the account lost its verified email
  const user: TestUser = { uid: "stale-uid", name: "tara", phoneNumber: "+15550000015" }
  await createUsers([user])
  const code: string = "700109"
  await db("PUT", `ongoingGames/${code}`, finishedGame(user))
  await db("PUT", `ongoingGames/${NEXT_GAME_CODE}`, lobbyOf(user))
  const page: Page = await newPage(browser)
  await signIn(page, user)
  await enterGame(page, code, "/gameplay")
  await playfulButton(page, "Play again").waitFor()
  await updateUser(user, { emailVerified: false })
  await failApi("playAgain", 403, "EMAIL_REQUIRED", { times: 2 })
  await playfulButton(page, "Play again").click()
  await screen(page, "Verify your email").waitFor()
  await page.context().close()
})

test("/playAgain says why it can't join, and goes home without a finished game", async ({
  browser,
}) => {
  const page: Page = await newPage(browser)
  await signIn(page, ALICE)
  await page.goto("/playAgain")
  await page.waitForURL((url) => url.pathname === "/")

  await page.evaluate(() => localStorage.setItem("gameCode", "700110"))
  await failApi("playAgain", 404, "GAME_NOT_FOUND")
  await page.goto("/playAgain")
  await expect(page.getByRole("alert")).toHaveText(
    "Couldn't join the next game: Failure requested by the test",
  )
  await playfulButton(page, "Home").click()
  await page.waitForURL((url) => url.pathname === "/")
  await page.context().close()
})

test("on small phones, every email screen scrolls down to its last button", async ({ browser }) => {
  const user: TestUser = await createPhoneUser("umar")
  const page: Page = await newPage(browser)
  await signIn(page, user)
  // With a remembered game, for the tallest screens
  await enterGame(page, NEW_GAME_CODE, "/")
  const signOut: Locator = page.getByRole("button", { name: "Sign out" })
  await screen(page, "Add your email").waitFor()
  await expectFitsSmallPhones(page, signOut)

  await setGamesForSelf([listedGame("700111", Date.now())])
  await typeEmail(page, emailOf(user))
  await screen(page, "You're in a game").waitFor()
  const notPlaying: Locator = page.getByRole("button", { name: "I'm not playing it any more" })
  await expectFitsSmallPhones(page, notPlaying)
  await notPlaying.click()

  await screen(page, "Verify your email").waitFor()
  await expectFitsSmallPhones(page, signOut)
  await openVerificationLink(emailOf(user))
  await playfulButton(page, "I've verified my email").click()
  await screen(page, "Email verified").waitFor()
  await expectFitsSmallPhones(page, playfulButton(page, "Continue"))
  await page.context().close()
})

test("a player can sign out instead of adding an email", async ({ browser }) => {
  const user: TestUser = await createPhoneUser("vera")
  const page: Page = await newPage(browser)
  await signIn(page, user)
  await screen(page, "Add your email").waitFor()
  await page.getByRole("button", { name: "Sign out" }).click()
  await page.waitForURL("**/login")
  await playfulButton(page, "Continue with email").waitFor()
  await page.context().close()
})
