import {
  type Browser,
  type BrowserContextOptions,
  expect,
  type Locator,
  type Page,
  type Route,
  test,
} from "@playwright/test"

import {
  type Account,
  accountOf,
  accountWithEmail,
  apiCalls,
  authError,
  board,
  chooseGoogleAccount,
  createEmailUser,
  db,
  emailOf,
  enterGame,
  gameInProgress,
  openGoogle,
  openVerificationLink,
  PASSWORD,
  phoneLink,
  playfulButton,
  resetApi,
  screen,
  signIn,
  sleep,
  type TestUser,
  useNewGoogleAccount,
} from "./helpers"

/*
 * Signing in with Google, and creating an account with an email. The app loads a script from
 * apis.google.com for the Google window, also with the emulator, which has a stand-in for it.
 */

async function newPage(browser: Browser, options?: BrowserContextOptions): Promise<Page> {
  return (await browser.newContext(options)).newPage()
}

let emailCount: number = 0

/** An email that no account has. */
function newEmail(name: string): string {
  return `${name}-${test.info().workerIndex}-${++emailCount}@gmail.com`
}

const nickname: (page: Page) => Locator = (page) => page.locator("#nickname")
const field: (page: Page, label: string) => Locator = (page, label) =>
  page.getByLabel(label, { exact: true })
const link: (page: Page, name: string) => Locator = (page, name) =>
  page.getByRole("button", { name, exact: true })

/** The codes sent to /joinGame since the last reset, after the time for one too many to arrive. */
async function joins(): Promise<unknown[]> {
  await sleep(1500)
  return (await apiCalls())
    .filter((call) => call.endpoint === "joinGame")
    .map((call) => call.body.code)
}

/** A lobby that the player with this email is already in: the fake API doesn't add them. */
async function putLobby(code: string, email: string, name: string): Promise<Account> {
  const account: Account = (await accountWithEmail(email)) as Account
  const game: any = gameInProgress({
    ownerId: "carol",
    status: "waiting",
    subStatus: null,
    currentSession: null,
    startedAt: null,
  })
  game.players[0] = { ...game.players[0], id: account.localId, name }
  game.connected = { [account.localId]: false, carol: true }
  await db("PUT", `ongoingGames/${code}`, game)
  return account
}

async function chooseNickname(page: Page, name: string): Promise<void> {
  // The home page has the same field behind the window
  await page.getByLabel("Your nickname").last().fill(name)
  await playfulButton(page, "Save").click()
}

async function openCreateAccount(page: Page): Promise<void> {
  await link(page, "Create account").click()
  await expect(screen(page, "Create an account")).toBeFocused()
}

async function typeAccount(page: Page, email: string, password: string = PASSWORD): Promise<void> {
  await field(page, "Email").fill(email)
  await field(page, "Password").fill(password)
}

/** The browser refuses every window from now on. */
async function blockWindows(page: Page): Promise<void> {
  await page.evaluate(() => (window.open = () => null))
}

test.beforeEach(async () => {
  await resetApi()
})

test("a new Google player who opened a join link chooses a nickname, then joins", async ({
  browser,
}) => {
  const email: string = newEmail("nora")
  const code: string = "700401"
  const page: Page = await newPage(browser)
  await page.goto(`/join/${code}`)
  await expect(page).toHaveURL(/\/login\?next=/)
  await useNewGoogleAccount(await openGoogle(page), email, "norareal")

  // Google's word is enough for the email
  await page.getByText("Choose a nickname").waitFor()
  expect(await joins()).toEqual([])
  await chooseNickname(page, "norareal")
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Choose something other than your Google name.",
  )
  const { localId } = await putLobby(code, email, "nora")
  await chooseNickname(page, "nora")
  await page.getByText("Waiting for others to join...").waitFor()
  expect(await joins()).toEqual([code])
  expect(await accountOf(localId)).toMatchObject({ displayName: "nora", emailVerified: true })
  await expect(page.locator("body")).not.toContainText("norareal")
  await page.context().close()
})

test("Google opens the account that has its email, and never hides a game", async ({ browser }) => {
  const user: TestUser = await createEmailUser("olga", { hasPhone: true })
  const code: string = "700402"
  const game: any = gameInProgress()
  game.players[0] = { ...game.players[0], id: user.uid, name: user.name }
  game.connected = { [user.uid]: false, carol: true }
  await db("PUT", `ongoingGames/${code}`, game)
  const playing: Page = await newPage(browser)
  await signIn(playing, user)
  await enterGame(playing, code, "/gameplay")
  await board(playing).waitFor({ state: "attached" })

  const page: Page = await newPage(browser)
  await page.goto("/login")
  await useNewGoogleAccount(await openGoogle(page), emailOf(user), "Olga Real")
  // Google replaces the nickname, and the app puts it back without asking
  await expect(nickname(page)).toHaveValue("olga")
  await expect(page.getByText("Choose a nickname")).toHaveCount(0)
  const account: Account | undefined = await accountOf(user.uid)
  expect(account).toMatchObject({ email: emailOf(user), phoneNumber: user.phoneNumber })
  expect(account?.providerUserInfo?.map(({ providerId }) => providerId).sort()).toEqual([
    "google.com",
    "password",
    "phone",
  ])

  expect(account?.displayName).toBe("olga")

  // The other device goes on with its game
  await playing.reload()
  await board(playing).waitFor({ state: "attached" })
  await sleep(1000)
  await expect(playing.getByText("Choose a nickname")).toHaveCount(0)
  await playing.context().close()

  // Not asked the next time either
  await page.goto("/logout")
  await chooseGoogleAccount(await openGoogle(page), emailOf(user))
  await expect(nickname(page)).toHaveValue("olga")
  await expect(page.getByText("Choose a nickname")).toHaveCount(0)
  await page.context().close()
})

test("an account is created with an email, which is verified before joining", async ({
  browser,
}) => {
  const email: string = newEmail("pia")
  const code: string = "700403"
  const page: Page = await newPage(browser)
  await page.goto(`/join/${code}`)
  await openCreateAccount(page)
  await typeAccount(page, email, "short")
  await field(page, "Password").press("Enter")
  await expect(page.getByRole("alert")).toHaveText("Error: Choose a longer password.")
  await field(page, "Email").fill("pia")
  await field(page, "Password").fill(PASSWORD)
  await playfulButton(page, "Create account").last().click()
  await expect(page.getByRole("alert")).toHaveText("Error: Enter a valid email.")
  await field(page, "Email").fill(email)
  await field(page, "Password").press("Enter")

  await screen(page, "Verify your email").waitFor()
  await expect(page.getByText(`We sent a link to ${email}.`)).toBeVisible()
  // It has no phone number to fall back on, so its email can't be taken off
  await expect(page.getByText("Wrong address? Sign out and create an account")).toBeVisible()
  await expect(playfulButton(page, "Use another email")).toHaveCount(0)
  await openVerificationLink(email)
  await playfulButton(page, "I've verified my email").click()
  await screen(page, "Email verified").waitFor()
  await playfulButton(page, "Continue").click()
  await page.getByText("Choose a nickname").waitFor()
  expect(await joins()).toEqual([])

  await putLobby(code, email, "pia")
  await chooseNickname(page, "pia")
  await page.getByText("Waiting for others to join...").waitFor()
  expect(await joins()).toEqual([code])
  await page.context().close()
})

test("an account whose link couldn't be sent can ask for another", async ({ browser }) => {
  const email: string = newEmail("quinn")
  const page: Page = await newPage(browser)
  await page.goto("/login")
  await openCreateAccount(page)
  await page.route(
    "**/accounts:sendOobCode*",
    (route: Route) => route.fulfill(authError("TOO_MANY_ATTEMPTS_TRY_LATER")),
    { times: 1 },
  )
  await typeAccount(page, email)
  await playfulButton(page, "Create account").last().click()
  await expect(page.getByText(`Open the link sent to ${email}. If you didn't get`)).toBeVisible()
  await playfulButton(page, "Send again").click()
  await expect(page.getByText(`We sent a link to ${email}.`)).toBeVisible()
  await openVerificationLink(email)
  await page.context().close()
})

test("a taken email leads to the sign-in, with what was already typed", async ({ browser }) => {
  const user: TestUser = await createEmailUser("rita")
  const page: Page = await newPage(browser)
  await page.goto("/login")
  await openCreateAccount(page)
  await typeAccount(page, emailOf(user))
  await playfulButton(page, "Create account").last().click()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: This email already has an account. Sign in instead.",
  )
  await link(page, "Sign in").click()
  await expect(screen(page, "Sign in")).toBeFocused()
  await expect(page.getByRole("alert")).toHaveCount(0)
  await playfulButton(page, "Sign in").click()
  await expect(nickname(page)).toHaveValue("rita")
  await page.context().close()
})

test("a closed or refused Google sign-in says so, and can be tried again", async ({ browser }) => {
  const page: Page = await newPage(browser)
  await page.goto("/login")
  await (await openGoogle(page)).close()
  await expect(playfulButton(page, "Continue with Google")).toBeEnabled()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: The Google window was closed before the end. Try again.",
    { timeout: 20_000 },
  )

  // As Firebase answers for an address that Google doesn't manage itself
  const email: string = newEmail("sara")
  await page.route(
    "**/accounts:signInWithIdp*",
    (route: Route) => route.fulfill({ json: { needConfirmation: true, email } }),
    { times: 1 },
  )
  await useNewGoogleAccount(await openGoogle(page), email)
  await expect(page.getByRole("alert")).toHaveText(
    "Error: This email already has an account. Sign in the way you did before, then add Google in My account.",
  )

  // A window left open doesn't block the page: the next one is followed
  await openGoogle(page)
  await useNewGoogleAccount(await openGoogle(page), email)
  await page.getByText("Choose a nickname").waitFor()
  await page.context().close()
})

test("after a lost connection, the next try with Google starts afresh", async ({ browser }) => {
  const page: Page = await newPage(browser)
  await page.goto("/login?next=/join/700406")
  const email: string = newEmail("nora")
  await page.route("**/accounts:signInWithIdp*", (route: Route) => route.abort(), { times: 1 })
  await useNewGoogleAccount(await openGoogle(page), email)
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Couldn't connect. Check your connection.",
  )

  // Firebase would go on failing until the page is loaded again
  const reload: Promise<unknown> = page.waitForEvent("load")
  await playfulButton(page, "Continue with Google").click()
  await reload
  expect(new URL(page.url()).searchParams.get("next")).toBe("/join/700406")
  await useNewGoogleAccount(await openGoogle(page), email)
  await page.getByText("Choose a nickname").waitFor()
  await page.context().close()
})

test("a blocked Google window becomes a page, where the app can come back from it", async ({
  browser,
}) => {
  const email: string = newEmail("tess")
  const code: string = "700404"
  const page: Page = await newPage(browser)
  await page.goto(`/join/${code}`)
  await playfulButton(page, "Continue with Google").waitFor()
  await blockWindows(page)
  await playfulButton(page, "Continue with Google").click()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Your browser blocked the Google window. Try again.",
  )

  // As on the live site, whose own address has Google's sign-in pages (see live_site.ts)
  await page.evaluate(async () => {
    const path: string = "/src/lib/firebase.ts"
    const { app } = await import(path)
    app.options.authDomain = location.host
  })
  await playfulButton(page, "Continue with Google").click()
  await page.waitForURL(/:9099\//)
  await useNewGoogleAccount(page, email, "Tess Real")
  // Back in the app, on the way to the same game
  await page.getByText("Choose a nickname").waitFor()
  expect(new URL(page.url()).pathname).toBe(`/join/${code}`)
  await page.context().close()
})

test("what went wrong on Google's page is said once the app is back", async ({ browser }) => {
  const page: Page = await newPage(browser)
  await page.goto("/login")
  await playfulButton(page, "Continue with Google").waitFor()
  await blockWindows(page)
  await page.evaluate(async () => {
    const path: string = "/src/lib/firebase.ts"
    const { app } = await import(path)
    app.options.authDomain = location.host
  })
  await page.route(
    "**/accounts:signInWithIdp*",
    (route: Route) => route.fulfill(authError("TOO_MANY_ATTEMPTS_TRY_LATER")),
    { times: 1 },
  )
  await playfulButton(page, "Continue with Google").click()
  await page.waitForURL(/:9099\//)
  await useNewGoogleAccount(page, newEmail("ugo"))
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Too many tries. Wait a little and try again.",
  )
  await page.reload()
  await playfulButton(page, "Continue with Google").waitFor()
  await expect(page.getByRole("alert")).toHaveCount(0)
  await page.context().close()
})

test("the browser of a chat app gets the link to open elsewhere, and the other ways in", async ({
  browser,
}) => {
  const code: string = "700405"
  const page: Page = await newPage(browser, {
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerLiteForiOS;FBAV/517.0.0.45.107]",
  })
  await page.goto(`/join/${code}`)
  await expect(
    page.getByText("To use Google, open this page in Safari or Chrome.", { exact: true }),
  ).toBeVisible()
  await expect(playfulButton(page, "Continue with Google")).toHaveCount(0)
  await expect(field(page, "Password")).toBeEnabled()
  await expect(phoneLink(page)).toBeEnabled()

  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => void (document.body.dataset.copied = text) },
    })
  })
  await playfulButton(page, "Copy the link").click()
  await expect(playfulButton(page, "Copied")).toBeVisible()
  const origin: string = new URL(page.url()).origin
  await expect(page.locator("body")).toHaveAttribute("data-copied", `${origin}/join/${code}`)
  await expect(playfulButton(page, "Copy the link")).toBeVisible()

  // Google can't verify an email there either
  await openCreateAccount(page)
  await typeAccount(page, newEmail("cleo"))
  await playfulButton(page, "Create account").click()
  await screen(page, "Verify your email").waitFor()
  await expect(playfulButton(page, "I've verified my email")).toBeVisible()
  await expect(playfulButton(page, "Verify with Google")).toHaveCount(0)
  await page.context().close()
})

test("the sign-in page shows every way in, and a new account only asks for an email", async ({
  browser,
}) => {
  const page: Page = await newPage(browser, { viewport: { width: 390, height: 661 } })
  await page.goto("/login")
  // An iPhone in Safari shows all of it without scrolling
  await expect(screen(page, "Sign in")).toBeInViewport({ ratio: 1 })
  await expect(phoneLink(page)).toBeInViewport({ ratio: 1 })
  // As high as a finger needs, once the window has finished growing
  await expect
    .poll(async () => (await phoneLink(page).boundingBox())?.height)
    .toBeGreaterThanOrEqual(44)
  await phoneLink(page).click()
  await expect(playfulButton(page, "Send OTP")).toBeVisible()
  await playfulButton(page, "Back").click()

  // What is typed stays from one screen to the other
  await typeAccount(page, "cora@example.com")
  await openCreateAccount(page)
  await expect(field(page, "Email")).toHaveValue("cora@example.com")
  await expect(phoneLink(page)).toHaveCount(0)
  await expect(playfulButton(page, "Continue with Google")).toHaveCount(0)
  await playfulButton(page, "Back").click()
  await expect(phoneLink(page)).toBeVisible()
  await openCreateAccount(page)
  await link(page, "Sign in").click()
  await expect(phoneLink(page)).toBeVisible()
  await expect(field(page, "Password")).toHaveValue(PASSWORD)
  await page.context().close()
})
