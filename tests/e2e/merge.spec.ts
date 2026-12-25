import { type Browser, expect, type Locator, type Page, type Route, test } from "@playwright/test"

import type { MergeGames } from "./fake-api"
import {
  type Account,
  accountOf,
  accountWithEmail,
  apiCalls,
  chooseGoogleAccount,
  createEmailUser,
  createPhoneUser,
  deleteAccount,
  emailOf,
  enterGame,
  expectFitsSmallPhones,
  expectNoEmail,
  failApi,
  latestEmailLink,
  openGoogle,
  openVerificationLink,
  PASSWORD,
  pinBoxes,
  playfulButton,
  resetApi,
  screen,
  sendSmsCode,
  setMergePreview,
  signIn,
  sleep,
  type TestUser,
  typeEmail,
  until,
  updateUser,
  useNewGoogleAccount,
} from "./helpers"

/*
 * A phone player adds an email that already has an account. If they can sign in to it, the two
 * accounts become one. Nothing is asked if the other one has no games. The fake API doesn't have the games: tests/full-game/merge.spec.ts merges
 * two accounts with the real one.
 */

const TAKEN: string = "This email already has an account"
const MERGE: string = "Put your two accounts together?"
const NEW_PASSWORD: string = "another-password"
const HOUR_MS: number = 60 * 60 * 1000

const GAMES: Partial<MergeGames> = {
  thisAccount: { games: 3, unfinishedGames: 0 },
  otherAccount: { games: 1, unfinishedGames: 0 },
}
const SHARED_GAMES: Partial<MergeGames> = { ...GAMES, sharedGames: 2 }

const nickname: (page: Page) => Locator = (page) => page.locator("#nickname")
const link: (page: Page, name: string) => Locator = (page, name) =>
  page.getByRole("button", { name, exact: true })

/** A phone player on "Add your email", and the account that already has the email. */
async function start(
  browser: Browser,
  { path, ...options }: { path?: string; hasPhone?: boolean; usesGoogle?: boolean } = {},
): Promise<{ page: Page; user: TestUser; other: TestUser; email: string }> {
  const user: TestUser = await createPhoneUser("alma")
  const other: TestUser = await createEmailUser("otto", options)
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user, path)
  await screen(page, "Add your email").waitFor()
  return { page, user, other, email: emailOf(other) }
}

async function typeOtherPassword(page: Page, email: string, password: string): Promise<void> {
  await page.getByLabel(`Password of ${email}`).fill(password)
  await playfulButton(page, "Continue").click()
}

/** Opens the link of the last "Forgot password" email. */
async function resetPassword(email: string): Promise<void> {
  const resetLink: string | undefined = await latestEmailLink(email, "PASSWORD_RESET")
  expect((await fetch(`${resetLink}&newPassword=${NEW_PASSWORD}`)).ok).toBe(true)
}

/** What was asked of /mergeAccounts, and with which account signed in. */
async function mergeCalls(): Promise<{ uid: string | undefined; keep: unknown }[]> {
  return (await apiCalls())
    .filter(({ endpoint }) => endpoint === "mergeAccounts")
    .map(({ uid, body }) => ({ uid, keep: body.keep }))
}

/** The account of the player has the email, verified, and the other one is gone. */
async function expectMerged(user: TestUser, other: TestUser): Promise<void> {
  expect(await accountOf(other.uid)).toBeUndefined()
  expect(await accountOf(user.uid)).toMatchObject({
    email: emailOf(other),
    emailVerified: true,
    displayName: user.name,
    phoneNumber: user.phoneNumber,
  })
  expect(await latestEmailLink(emailOf(other), "VERIFY_EMAIL")).toBeUndefined()
}

/** Lets a request do its work, then loses its answer. */
async function loseAnswer(page: Page, url: string): Promise<void> {
  await page.route(
    url,
    async (route: Route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
}

test.beforeEach(async () => {
  await resetApi()
  await setMergePreview(GAMES)
})

test("two accounts become one, with nothing more to verify", async ({ browser }) => {
  const { page, user, other, email } = await start(browser)
  // By chance, or because it's theirs: the password they want is the one that the account has
  await typeEmail(page, ` ${email.toUpperCase()}`)
  await expect(screen(page, MERGE)).toBeFocused()
  await expect(page.getByText("Phone account: 3 games")).toBeVisible()
  await expect(page.getByText(/Account of .*: 1 game$/i)).toBeVisible()
  expect(await mergeCalls()).toEqual([])

  await playfulButton(page, "Merge").click()
  await expect(screen(page, "Your accounts are merged")).toBeFocused()
  await expect(page.getByText(`You can now sign in with ${email}`)).toBeVisible()
  expect(await mergeCalls()).toEqual([{ uid: user.uid, keep: "both" }])
  await expectMerged(user, other)
  await playfulButton(page, "Continue").click()
  await expect(nickname(page)).toHaveValue("alma")

  // Later, with the email
  await page.goto("/logout")
  await playfulButton(page, "Continue with email").click()
  await page.getByLabel("Email", { exact: true }).fill(email)
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD)
  await playfulButton(page, "Sign in").click()
  await expect(nickname(page)).toHaveValue("alma")
  await page.context().close()
})

for (const password of [PASSWORD, "the-one-i-want"]) {
  test(`an account without games is merged without a question, and its password is ${
    password === PASSWORD ? "the one typed first" : "said to be the one that stays"
  }`, async ({ browser }) => {
    const { page, user, other, email } = await start(browser)
    await setMergePreview({ thisAccount: { games: 3, unfinishedGames: 1 } })
    await typeEmail(page, email, password)
    if (password !== PASSWORD) await typeOtherPassword(page, email, PASSWORD)
    await screen(page, "Email verified").waitFor()
    await expect(
      page.getByText(
        `From now on, sign in with ${email}${
          password === PASSWORD ? "." : " and the other account's password."
        }`,
        { exact: true },
      ),
    ).toBeVisible()
    expect(await mergeCalls()).toEqual([{ uid: user.uid, keep: "both" }])
    await expectMerged(user, other)
    await page.context().close()
  })
}

test("a join link goes on after the merge", async ({ browser }) => {
  const { page, email } = await start(browser, { path: "/join/700201" })
  await typeEmail(page, email)
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  expect((await apiCalls()).filter(({ endpoint }) => endpoint === "joinGame")).toEqual([])
  await playfulButton(page, "Continue").click()
  await expect
    .poll(async () => (await apiCalls()).find(({ endpoint }) => endpoint === "joinGame")?.body.code)
    .toBe("700201")
  await page.context().close()
})

test("the other password is asked for, can be replaced, and becomes the account's", async ({
  browser,
}) => {
  const { page, user, other, email } = await start(browser)
  await typeEmail(page, email, "the-one-i-want")
  await expect(screen(page, TAKEN)).toBeFocused()
  await expect(page.getByRole("alert")).toHaveCount(0)

  await typeOtherPassword(page, email, "not-the-password")
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Wrong password. If you used Google with this email, continue with Google.",
  )
  // Meanwhile, the player is still signed in to their own account
  const tab: Page = await page.context().newPage()
  await tab.goto("/history")
  await tab.getByText("You haven't played any games yet.").waitFor()
  await expect.poll(async () => (await apiCalls()).at(-1)?.uid).toBe(user.uid)
  await tab.close()

  await link(page, "Forgot password?").click()
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(email)
  await playfulButton(page, "Send reset link").click()
  await page.getByText("If this email has an account, a link is on its way.").waitFor()
  await resetPassword(email)
  await playfulButton(page, "Back").click()
  await typeOtherPassword(page, email, NEW_PASSWORD)
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  await expect(page.getByText(`${email} and the other account's password.`)).toBeVisible()
  await expectMerged(user, other)

  // The number is theirs: nothing is asked about it later on
  await playfulButton(page, "Continue").click()
  await expect(nickname(page)).toHaveValue("alma")
  await page.goto("/logout")
  await playfulButton(page, "Continue with email").click()
  await page.getByLabel("Email", { exact: true }).fill(email)
  await page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD)
  await playfulButton(page, "Sign in").click()
  await expect(nickname(page)).toHaveValue("alma")
  await page.context().close()
})

test("an account whose email wasn't verified has it verified before the merge", async ({
  browser,
}) => {
  const { page, user, other, email } = await start(browser)
  await updateUser(other, { emailVerified: false })
  await typeEmail(page, email, "the-one-i-want")
  await typeOtherPassword(page, email, PASSWORD)
  await screen(page, "Verify your email").waitFor()
  await expect(page.getByText(`We sent a link to ${email}.`)).toBeVisible()
  await expectNoEmail(user)
  expect(await mergeCalls()).toEqual([])
  await openVerificationLink(email)
  await playfulButton(page, "I've verified my email").click()
  await screen(page, MERGE).waitFor()
  await expectNoEmail(user)
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  await expect(page.getByText(`${email} and the other account's password.`)).toBeVisible()
  expect(await accountOf(other.uid)).toBeUndefined()
  expect(await accountOf(user.uid)).toMatchObject({ email, emailVerified: true })
  await page.context().close()
})

test("an old number of the player's own doesn't stop the merge", async ({ browser }) => {
  const { page, user, other, email } = await start(browser, { hasPhone: true })
  await typeEmail(page, email)
  await expect(screen(page, "Is this your number?")).toBeFocused()
  await expect(page.getByText(`ending in ${other.phoneNumber.slice(-2)}.`)).toBeVisible()
  await playfulButton(page, "Yes, it's mine").click()
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  await expectMerged(user, other)
  await page.context().close()
})

test("an email on a stranger's account is taken off it, and they keep their account", async ({
  browser,
}) => {
  const { page, user, other, email } = await start(browser, { hasPhone: true })
  await typeEmail(page, email)
  await screen(page, "Is this your number?").waitFor()
  await playfulButton(page, "No").click()

  await screen(page, "Verify your email").waitFor()
  await expect(page.getByText("We took it off. It's yours now.")).toBeVisible()
  const stranger: Account | undefined = await accountOf(other.uid)
  expect(stranger).toMatchObject({ phoneNumber: other.phoneNumber, displayName: "otto" })
  expect(stranger?.email).toBeUndefined()
  await expectNoEmail(user)
  expect(await mergeCalls()).toEqual([])

  // On a new account, which has no games
  await setMergePreview({})
  await openVerificationLink(email)
  await playfulButton(page, "I've verified my email").click()
  await screen(page, "Email verified").waitFor()
  expect(await accountOf(user.uid)).toMatchObject({ email, emailVerified: true })
  expect(await accountOf(other.uid)).toMatchObject({ phoneNumber: other.phoneNumber })
  await page.context().close()
})

for (const isTheirs of [true, false]) {
  test(`after a new password on the login page, the phone number is asked about once: ${
    isTheirs ? "yes" : "no"
  }`, async ({ browser }) => {
    const user: TestUser = await createEmailUser("nils", { hasPhone: true })
    const email: string = emailOf(user)
    const page: Page = await (await browser.newContext()).newPage()
    await page.goto("/login")
    await playfulButton(page, "Continue with email").click()
    await page.getByLabel("Email", { exact: true }).fill(email)
    await link(page, "Forgot password?").click()
    await playfulButton(page, "Send reset link").click()
    await page.getByText("If this email has an account, a link is on its way.").waitFor()
    await resetPassword(email)
    await playfulButton(page, "Back").click()
    await page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD)
    await playfulButton(page, "Sign in").click()

    await expect(screen(page, "Is this your number?")).toBeFocused()
    await expectFitsSmallPhones(page, link(page, "Sign out"))
    // It isn't forgotten before it's answered
    await page.reload()
    await screen(page, "Is this your number?").waitFor()
    if (isTheirs) {
      await playfulButton(page, "Yes, it's mine").click()
      await expect(nickname(page)).toHaveValue("nils")
      await page.reload()
      await expect(nickname(page)).toHaveValue("nils")
      expect(await accountOf(user.uid)).toMatchObject({ email, phoneNumber: user.phoneNumber })
    } else {
      await playfulButton(page, "No").click()
      await page.waitForURL("**/login")
      await expect(page.getByText("We took it off. Now create your own account")).toBeVisible()
      await expectFitsSmallPhones(page, link(page, "About this game"))
      const stranger: Account | undefined = await accountOf(user.uid)
      expect(stranger).toMatchObject({ phoneNumber: user.phoneNumber })
      expect(stranger?.email).toBeUndefined()
    }
    await page.context().close()
  })
}

test("with a shared game, the phone account can be kept", async ({ browser }) => {
  const { page, user, other, email } = await start(browser)
  await setMergePreview(SHARED_GAMES)
  await typeEmail(page, email)
  await expect(screen(page, "These accounts can't be merged")).toBeFocused()
  await expect(page.getByText("They were in the same game 2 times")).toBeVisible()

  // Going back changes nothing
  await playfulButton(page, "Keep email account").click()
  await expect(screen(page, "Delete your phone account?")).toBeFocused()
  await expect(page.getByText("You'll lose its history of 3 games")).toBeVisible()
  await playfulButton(page, "Go back").click()
  await playfulButton(page, "Keep phone account").click()
  await expect(screen(page, "Delete the email account?")).toBeFocused()
  await expect(page.getByText("You'll lose its history of 1 game and")).toBeVisible()
  await expect(page.getByText(`It's the account of ${email}.`)).toBeVisible()
  expect(await mergeCalls()).toEqual([])

  await playfulButton(page, "Delete and continue").click()
  await screen(page, "Email verified").waitFor()
  expect(await mergeCalls()).toEqual([{ uid: user.uid, keep: "this" }])
  await expectMerged(user, other)
  await playfulButton(page, "Continue").click()
  await expect(nickname(page)).toHaveValue("alma")
  await page.context().close()
})

for (const isAnswerLost of [false, true]) {
  test(`with a shared game, the email account can be kept${
    isAnswerLost ? ", also when the answer is lost" : ""
  }`, async ({ browser }) => {
    const { page, user, other, email } = await start(browser)
    await enterGame(page, "700202", "/")
    await setMergePreview(SHARED_GAMES)
    await typeEmail(page, email)
    await playfulButton(page, "Keep email account").click()
    if (isAnswerLost) {
      await loseAnswer(page, "**/mergeAccounts")
      await playfulButton(page, "Delete and continue").click()
      await expect(page.getByRole("alert")).toContainText("Couldn't reach the server.")
    }
    await playfulButton(page, "Delete and continue").click()

    await expect(nickname(page)).toHaveValue("otto")
    expect(await page.evaluate(() => localStorage.getItem("gameCode"))).toBeNull()
    expect(await accountOf(user.uid)).toBeUndefined()
    expect(await accountOf(other.uid)).toMatchObject({ email, emailVerified: true })
    await page.reload()
    await expect(nickname(page)).toHaveValue("otto")
    await page.context().close()
  })
}

test("the email account that is kept doesn't ask again about its phone number", async ({
  browser,
}) => {
  const { page, user, other, email } = await start(browser, { hasPhone: true })
  await setMergePreview(SHARED_GAMES)
  await typeEmail(page, email, "the-one-i-want")
  await link(page, "Forgot password?").click()
  await playfulButton(page, "Send reset link").click()
  await page.getByText("If this email has an account, a link is on its way.").waitFor()
  await resetPassword(email)
  await playfulButton(page, "Back").click()
  await typeOtherPassword(page, email, NEW_PASSWORD)
  await playfulButton(page, "Yes, it's mine").click()
  await playfulButton(page, "Keep email account").click()
  await playfulButton(page, "Delete and continue").click()

  await expect(nickname(page)).toHaveValue("otto")
  await page.reload()
  await expect(nickname(page)).toHaveValue("otto")
  await expect(screen(page, "Is this your number?")).toHaveCount(0)
  expect(await accountOf(user.uid)).toBeUndefined()
  expect(await accountOf(other.uid)).toMatchObject({ email, phoneNumber: other.phoneNumber })
  await page.context().close()
})

test("a busy server and a changed choice say to try again", async ({ browser }) => {
  const { page, email } = await start(browser)
  await setMergePreview(SHARED_GAMES)
  await failApi("previewMerge", 500, undefined, { times: 1 })
  await typeEmail(page, email)
  await expect(page.getByRole("alert")).toHaveText("Error: Something went wrong. Try again.")
  await playfulButton(page, "Continue").click()

  await failApi("mergeAccounts", 409, "GAME_BUSY", { times: 1 })
  await playfulButton(page, "Keep phone account").click()
  await playfulButton(page, "Delete and continue").click()
  await expect(page.getByRole("alert")).toContainText("wait a few minutes")
  await expectFitsSmallPhones(page, playfulButton(page, "Go back"))
  await playfulButton(page, "Delete and continue").click()
  await screen(page, "Email verified").waitFor()
  await page.context().close()
})

test("an unfinished game stops the merge until it is over", async ({ browser }) => {
  const { page, email } = await start(browser)
  const availableAt: number = Date.now() + 20 * HOUR_MS
  await setMergePreview({
    thisAccount: { games: 3, unfinishedGames: 1 },
    otherAccount: { games: 2, unfinishedGames: 2 },
    availableAt,
  })
  await typeEmail(page, email)
  await expect(screen(page, "One of your accounts is in a game")).toBeFocused()
  await expect(page.getByText("Phone account: 1 unfinished game.")).toBeVisible()
  await expect(page.getByText(`Account of ${email}: 2 unfinished games.`)).toBeVisible()
  const day: string = new Date(Math.ceil(availableAt / 60_000) * 60_000).toLocaleDateString(
    "en-US",
    { weekday: "long", month: "long", day: "numeric" },
  )
  await expect(page.getByText(`you can merge from ${day}`)).toBeVisible()
  await expectFitsSmallPhones(page, link(page, "Use another email"))

  await playfulButton(page, "Game history").click()
  await page.waitForURL("**/history")
  await page.goBack()
  await typeEmail(page, email)
  await screen(page, "One of your accounts is in a game").waitFor()
  await setMergePreview(GAMES)
  await playfulButton(page, "Try again").click()

  // One that starts at the last moment stops it too
  await screen(page, MERGE).waitFor()
  await setMergePreview({ ...GAMES, thisAccount: { games: 4, unfinishedGames: 1 }, availableAt })
  await playfulButton(page, "Merge").click()
  await screen(page, "One of your accounts is in a game").waitFor()
  await page.context().close()
})

test("the server's wish for a recent sign-in is met with a code, before anything changes", async ({
  browser,
}) => {
  const { page, user, other, email } = await start(browser)
  await failApi("previewMerge", 403, "RECENT_SIGN_IN_REQUIRED", { times: 1 })
  await typeEmail(page, email)
  await expect(screen(page, "Confirm it's you")).toBeFocused()
  await expect(page.getByText(`sign in to the account of ${email}.`)).toBeVisible()
  await expectFitsSmallPhones(page, link(page, "Sign out"))
  expect(await accountOf(other.uid)).toBeDefined()

  const confirm: () => Promise<void> = async () => {
    const code: string = await sendSmsCode(page, user)
    await pinBoxes(page).first().click()
    await page.keyboard.type(code)
    await playfulButton(page, "Confirm").click()
  }
  await confirm()
  await screen(page, MERGE).waitFor()

  // Going back leaves the choice open
  await failApi("mergeAccounts", 403, "RECENT_SIGN_IN_REQUIRED", { times: 2 })
  await playfulButton(page, "Merge").click()
  await screen(page, "Confirm it's you").waitFor()
  await playfulButton(page, "Back").click()
  await playfulButton(page, "Merge").click()
  await screen(page, "Confirm it's you").waitFor()
  expect(await accountOf(other.uid)).toBeDefined()
  await confirm()
  await screen(page, "Your accounts are merged").waitFor()
  await expectMerged(user, other)
  await page.context().close()
})

test("a proof that is too old is asked for again, unless the other account is gone", async ({
  browser,
}) => {
  const { page, user, other, email } = await start(browser)
  await typeEmail(page, email)
  await screen(page, MERGE).waitFor()
  await failApi("mergeAccounts", 403, "OTHER_ACCOUNT_UNPROVEN", { times: 1 })
  await playfulButton(page, "Merge").click()
  await screen(page, TAKEN).waitFor()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Please sign in to the other account again.",
  )
  await typeOtherPassword(page, email, PASSWORD)
  await screen(page, MERGE).waitFor()

  // The first try worked. In the auth emulator, the real API answers this to the second one.
  await loseAnswer(page, "**/mergeAccounts")
  await playfulButton(page, "Merge").click()
  await expect(page.getByRole("alert")).toContainText("Couldn't reach the server.")
  await failApi("mergeAccounts", 403, "OTHER_ACCOUNT_UNPROVEN", { times: 1 })
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  await expectMerged(user, other)
  await page.context().close()
})

test("an email freed without a merge is verified on a new account, not on the player's", async ({
  browser,
}) => {
  const { page, user, other, email } = await start(browser)
  await typeEmail(page, email)
  await screen(page, MERGE).waitFor()
  await deleteAccount(other.uid)
  await playfulButton(page, "Merge").click()
  await expect(page.getByText(`We sent a link to ${email}.`)).toBeVisible()
  await expectNoEmail(user)

  await setMergePreview({})
  await openVerificationLink(email)
  await playfulButton(page, "I've verified my email").click()
  await screen(page, "Email verified").waitFor()
  expect(await accountOf(user.uid)).toMatchObject({ email, emailVerified: true })
  await page.context().close()
})

test("a refused merge isn't said to be done when the connection drops", async ({ browser }) => {
  const { page, user, other, email } = await start(browser)
  await typeEmail(page, email)
  await screen(page, MERGE).waitFor()
  await failApi("mergeAccounts", 403, "OTHER_ACCOUNT_UNPROVEN", { times: 1 })
  await page.route("**/accounts:signUp*", (route: Route) => route.abort())
  await playfulButton(page, "Merge").click()
  await expect(screen(page, "Add your email")).toBeFocused()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Couldn't connect. Check your connection.",
  )
  expect(await accountOf(other.uid)).toBeDefined()

  await page.unroute("**/accounts:signUp*")
  await playfulButton(page, "Continue").click()
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  await expectMerged(user, other)
  await page.context().close()
})

test("a merge whose answer was lost goes on more than an hour later", async ({ browser }) => {
  const { page, user, other, email } = await start(browser)
  await typeEmail(page, email)
  await screen(page, MERGE).waitFor()
  await loseAnswer(page, "**/mergeAccounts")
  await playfulButton(page, "Merge").click()
  await expect(page.getByRole("alert")).toContainText("Couldn't reach the server.")

  // The proof has expired, and Firebase doesn't renew it for a deleted account
  await page.evaluate((lateMs) => {
    const now: () => number = Date.now
    Date.now = () => now() + lateMs
  }, 1.1 * HOUR_MS)
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  await expectMerged(user, other)
  await page.context().close()
})

test("a merge finished in another tab isn't started again", async ({ browser }) => {
  const { page, user, other, email } = await start(browser)
  await typeEmail(page, email, "the-one-i-want")
  await screen(page, TAKEN).waitFor()

  const tab: Page = await page.context().newPage()
  await tab.goto("/")
  await typeEmail(tab, email)
  await playfulButton(tab, "Merge").click()
  await screen(tab, "Your accounts are merged").waitFor()

  // That password now opens the player's own account
  await typeOtherPassword(page, email, PASSWORD)
  await expect(screen(page, "Email verified")).toBeFocused()
  expect((await mergeCalls()).length).toBe(1)
  await expectMerged(user, other)
  await playfulButton(page, "Continue").click()
  await expect(nickname(page)).toHaveValue("alma")
  await page.context().close()
})

for (const isClosed of [false, true]) {
  test(`a merge that stops before the email is added goes on${
    isClosed ? " after the app was closed" : ""
  }`, async ({ browser }) => {
    const { page, user, other, email } = await start(browser)
    await typeEmail(page, email)
    await screen(page, MERGE).waitFor()
    await page.route("**/accounts:signUp*", (route: Route) => route.abort())
    await playfulButton(page, "Merge").click()
    await expect(screen(page, "One last step")).toBeFocused()
    await expect(page.getByRole("alert")).toHaveText(
      "Error: Couldn't connect. Check your connection.",
    )
    await expect(page.getByText("Your games are together.")).toBeVisible()
    await expectFitsSmallPhones(page, link(page, "Use another email"))

    await page.unroute("**/accounts:signUp*")
    if (isClosed) {
      // Nobody has the email now: it starts again like a new one
      await page.reload()
      await setMergePreview({})
      await typeEmail(page, email)
      await openVerificationLink(email)
      await playfulButton(page, "I've verified my email").click()
      await screen(page, "Email verified").waitFor()
      expect(await accountOf(other.uid)).toBeUndefined()
      expect(await accountOf(user.uid)).toMatchObject({ email, emailVerified: true })
    } else {
      await playfulButton(page, "Try again").click()
      await screen(page, "Your accounts are merged").waitFor()
      await expectMerged(user, other)
    }
    await page.context().close()
  })
}

test("the lost answer to adding the email doesn't ask for a link", async ({ browser }) => {
  const { page, user, other, email } = await start(browser)
  await typeEmail(page, email)
  await screen(page, MERGE).waitFor()
  await loseAnswer(page, "**/accounts:signUp*")
  // The emulator ends the sessions that started before the second in which an email is added
  await sleep(1100)
  await playfulButton(page, "Merge").click()
  await screen(page, "One last step").waitFor()
  await updateUser(user, { validSince: "0" })
  await playfulButton(page, "Try again").click()
  await screen(page, "Your accounts are merged").waitFor()
  await expectMerged(user, other)
  await page.context().close()
})

for (const isClosed of [false, true]) {
  test(`a merge whose last answer never came is finished ${
    isClosed ? "when the app is opened again" : "with the button"
  }`, async ({ browser }) => {
    const { page, user, other, email } = await start(browser)
    await typeEmail(page, email)
    await failApi("finishMerge", 500, undefined, isClosed ? { delayMs: 8000 } : {})
    await playfulButton(page, "Merge").click()
    if (isClosed) {
      await until(async () => (await accountOf(user.uid))?.email === email, "the email to be added")
      await page.goto("about:blank")
      await resetApi()
      await page.goto("/")
      await screen(page, "Email verified").waitFor()
      await expectMerged(user, other)
    } else {
      await screen(page, "Verify your email").waitFor()
      await resetApi()
      await playfulButton(page, "I've verified my email").click()
      await screen(page, "Your accounts are merged").waitFor()
      expect(await accountOf(user.uid)).toMatchObject({ email, emailVerified: true })
    }
    await page.context().close()
  })
}

test("on small phones, every merge screen scrolls down to its last button", async ({ browser }) => {
  const { page, email } = await start(browser, { hasPhone: true })
  await setMergePreview(SHARED_GAMES)
  const useAnother: Locator = link(page, "Use another email")
  await typeEmail(page, email, "the-one-i-want")
  await screen(page, TAKEN).waitFor()
  await expectFitsSmallPhones(page, useAnother)
  await link(page, "Forgot password?").click()
  await expectFitsSmallPhones(page, playfulButton(page, "Back"))
  await playfulButton(page, "Back").click()
  await typeOtherPassword(page, email, PASSWORD)
  await screen(page, "Is this your number?").waitFor()
  await expectFitsSmallPhones(page, useAnother)
  await playfulButton(page, "Yes, it's mine").click()
  await screen(page, "These accounts can't be merged").waitFor()
  await expectFitsSmallPhones(page, useAnother)
  await playfulButton(page, "Keep email account").click()
  await expectFitsSmallPhones(page, playfulButton(page, "Go back"))
  await playfulButton(page, "Go back").click()
  await useAnother.click()

  await setMergePreview(GAMES)
  await typeEmail(page, email)
  await playfulButton(page, "Yes, it's mine").click()
  await screen(page, MERGE).waitFor()
  await expectFitsSmallPhones(page, useAnother)
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  await expectFitsSmallPhones(page, playfulButton(page, "Continue"))
  await page.context().close()
})

// The app loads a script from apis.google.com for the Google window, also with the emulator
test("an account opened with Google is merged too, but not another Google account", async ({
  browser,
}) => {
  const { page, user, other, email } = await start(browser, { usesGoogle: true })
  await typeEmail(page, email)
  await screen(page, TAKEN).waitFor()

  const strangersEmail: string = `not-${email}`
  const wrongWindow: Page = await openGoogle(page)
  await useNewGoogleAccount(wrongWindow, strangersEmail)
  await expect(page.getByRole("alert")).toHaveText("Error: That Google account uses another email.")
  // Signing in with it made an account, which nobody needs
  expect(await accountWithEmail(strangersEmail)).toBeUndefined()

  // A window left open doesn't block the page: the next one is followed
  await openGoogle(page)
  const rightWindow: Page = await openGoogle(page)
  await chooseGoogleAccount(rightWindow, email)
  await screen(page, MERGE).waitFor()
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  await expect(page.getByText(`${email} and the password you chose.`)).toBeVisible()
  await expectMerged(user, other)

  // The password is the one typed at first
  await page.goto("/logout")
  await playfulButton(page, "Continue with email").click()
  await page.getByLabel("Email", { exact: true }).fill(email)
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD)
  await playfulButton(page, "Sign in").click()
  await page.waitForURL((url) => url.pathname === "/")
  await page.context().close()
})

test("the phone number of an account opened with Google is asked about too", async ({
  browser,
}) => {
  const { page, user, other, email } = await start(browser, { usesGoogle: true, hasPhone: true })
  await setMergePreview({ otherAccount: { games: 1, unfinishedGames: 1 } })
  await typeEmail(page, email)
  await chooseGoogleAccount(await openGoogle(page), email)
  await expect(screen(page, "Is this your number?")).toBeFocused()
  // Google keeps the email on that account
  await playfulButton(page, "No").click()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Couldn't take your email off that account. Use another email.",
  )
  expect(await accountOf(other.uid)).toMatchObject({ email, phoneNumber: other.phoneNumber })

  // An account without a password can still be opened to finish its game
  await playfulButton(page, "Yes, it's mine").click()
  await expect(page.getByText('It has no password: sign out, tap "Continue')).toBeVisible()
  await expectFitsSmallPhones(page, link(page, "Use another email"))
  await setMergePreview(GAMES)
  await playfulButton(page, "Try again").click()
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  await expectMerged(user, other)
  await page.context().close()
})

test("a Google account that is kept needs a nickname other than its Google name", async ({
  browser,
}) => {
  const { page, other, email } = await start(browser, { usesGoogle: true })
  await setMergePreview(SHARED_GAMES)
  await typeEmail(page, email)
  await chooseGoogleAccount(await openGoogle(page), email)
  await playfulButton(page, "Keep email account").click()
  await playfulButton(page, "Delete and continue").click()

  await page.getByText("Choose a nickname").waitFor()
  // The home page has the same field behind the window
  const newNickname: Locator = page.getByLabel("Your nickname").last()
  await newNickname.fill("otto")
  await playfulButton(page, "Save").click()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Choose something other than your Google name.",
  )
  await newNickname.fill("ottokar")
  await playfulButton(page, "Save").click()
  await expect(nickname(page)).toHaveValue("ottokar")
  expect((await accountOf(other.uid))?.displayName).toBe("ottokar")
  await page.context().close()
})

test("an email that Google hasn't verified isn't taken from the account it opens", async ({
  browser,
}) => {
  const { page, user, other, email } = await start(browser, { usesGoogle: true })
  await typeEmail(page, email)
  await screen(page, TAKEN).waitFor()
  await updateUser(other, { emailVerified: false })
  await chooseGoogleAccount(await openGoogle(page), email)
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Google couldn't verify this email. Use another one.",
  )
  await expectNoEmail(user)
  expect(await mergeCalls()).toEqual([])
  await page.context().close()
})

test("a closed or blocked Google window says so, and can be tried again", async ({ browser }) => {
  const { page, email } = await start(browser, { usesGoogle: true })
  await typeEmail(page, email)
  await screen(page, TAKEN).waitFor()
  await (await openGoogle(page)).close()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: The Google window was closed before the end. Try again.",
    { timeout: 20_000 },
  )
  await page.evaluate(() => (window.open = () => null))
  await playfulButton(page, "Continue with Google").click()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Your browser blocked the Google window. Try again.",
  )
  await expect(playfulButton(page, "Continue with Google")).toBeEnabled()
  await page.context().close()
})
