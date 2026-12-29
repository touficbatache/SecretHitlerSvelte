import { type Browser, expect, type Locator, type Page, type Route, test } from "@playwright/test"

import type { MergeGames } from "./fake-api"
import {
  type Account,
  ACCOUNT_PAGE,
  accountLine,
  accountOf,
  accountWithEmail,
  apiCalls,
  authError,
  chooseGoogleAccount,
  comeBack,
  confirmEmail,
  createEmailUser,
  createPhoneUser,
  db,
  DOTS,
  emailOf,
  enterGame,
  expectFitsSmallPhones,
  expectNickname,
  expectNoEmail,
  failApi,
  hasMenuBar,
  homeNickname,
  isNewLook,
  latestEmailLink,
  openAccount,
  openGoogle,
  openMenu,
  openNickname,
  openVerificationLink,
  PASSWORD,
  pinBoxes,
  playfulButton,
  resetApi,
  saveNickname,
  screen,
  sendSmsCode,
  setGamesForSelf,
  setMergePreview,
  signIn,
  sleep,
  streamerMode,
  type TestUser,
  typeEmail,
  updateUser,
  useNewGoogleAccount,
} from "./helpers"

/*
 * Where players see their email and phone number, add Google, and change their email or
 * password. The app loads a script from apis.google.com for the Google window, also with the
 * emulator.
 */

const TITLE: string = ACCOUNT_PAGE
const PATH: string = "/account"

const link: (page: Page, name: string) => Locator = (page, name) =>
  page.getByRole("button", { name, exact: true })
/** Back to the home page. In the new look, the page about the account is a window over it, or a page on a phone. */
async function leaveAccount(page: Page): Promise<void> {
  await playfulButton(page, hasMenuBar(page) ? "Close" : "Back").click()
  // Until then, nothing can be typed in the page behind
  await expect(screen(page, TITLE)).toHaveCount(0)
}
const googleOf: (user: TestUser) => string = (user) => `${user.uid}@gmail.com`

/** Signs in with an email, which the page doesn't ask about. */
async function signInWithEmail(page: Page, user: TestUser): Promise<void> {
  await page.goto("/login")
  await page.getByLabel("Email", { exact: true }).fill(emailOf(user))
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD)
  await playfulButton(page, "Sign in").click()
  await homeNickname(page).waitFor()
}

/** A player with a phone number and a verified email, unless `hasPhone` is false. */
async function start(
  browser: Browser,
  name: string,
  { hasPhone = true }: { hasPhone?: boolean } = {},
): Promise<{ page: Page; user: TestUser }> {
  const user: TestUser = await createEmailUser(name, { hasPhone })
  const page: Page = await (await browser.newContext()).newPage()
  await signInWithEmail(page, user)
  await page.goto(PATH)
  await screen(page, TITLE).waitFor()
  return { page, user }
}

const namesOf: (account: Account | undefined) => string[] | undefined = (account) =>
  account?.providerUserInfo?.map(({ providerId }) => providerId).sort()

async function providersOf(user: TestUser): Promise<string[] | undefined> {
  return namesOf(await accountOf(user.uid))
}

/** Those of the account that a phone player's new email is verified on. */
async function newAccountProviders(user: TestUser): Promise<string[] | undefined> {
  return namesOf(await accountWithEmail(emailOf(user)))
}

/** A game that has just started, as the server lists it. */
const recentGame: () => Record<string, unknown> = () => ({
  code: "700303",
  createdAt: Date.now(),
  startedAt: Date.now(),
  playerCount: 5,
  visibility: "private",
  status: "election",
})

test.beforeEach(async () => {
  await resetApi()
})

test("the menu opens the page, and adding Google keeps the account as it is", async ({
  browser,
}) => {
  const user: TestUser = await createEmailUser("gina", { hasPhone: true })
  await db("PUT", `users/${user.uid}/settings`, { streamerMode: true })
  const page: Page = await (await browser.newContext()).newPage()
  await signInWithEmail(page, user)
  await openAccount(page)
  await page.waitForURL("**/account")
  await expect(screen(page, TITLE)).toBeFocused()
  // In streamer mode, which this player has on
  await expect(accountLine(page, "Phone", DOTS)).toBeVisible()
  await expect(accountLine(page, "Email", DOTS)).toBeVisible()
  await expect(accountLine(page, "Google")).toHaveCount(0)

  await useNewGoogleAccount(await openGoogle(page, "Add Google"), googleOf(user), "Gina Real")
  await expect(page.getByRole("status")).toHaveText("Google added.")
  await expect(accountLine(page, "Google", DOTS)).toBeVisible()
  await expect(playfulButton(page, "Add Google")).toHaveCount(0)
  expect(await providersOf(user)).toEqual(["google.com", "password", "phone"])
  expect(await accountOf(user.uid)).toMatchObject({
    email: emailOf(user),
    emailVerified: true,
    displayName: "gina",
    phoneNumber: user.phoneNumber,
  })

  await leaveAccount(page)
  await expectNickname(page, "gina")
  await openMenu(page)
  await expect(streamerMode(page, "on")).toBeVisible()
  await page.context().close()
})

test("in streamer mode, the email and the phone number only show while they are held", async ({
  browser,
}) => {
  const { page, user } = await start(browser, "stella")
  await expect(accountLine(page, "Email", emailOf(user))).toBeVisible()
  await expect(accountLine(page, "Phone", user.phoneNumber)).toBeVisible()
  await db("PUT", `users/${user.uid}/settings`, { streamerMode: true })
  await page.reload()
  const nothingShown: () => Promise<void> = async () => {
    const text: string = await page.content()
    expect(text).not.toContain(emailOf(user))
    expect(text).not.toContain(user.phoneNumber)
  }
  await expect(accountLine(page, "Email", DOTS)).toBeVisible()
  await expect(accountLine(page, "Phone", DOTS)).toBeVisible()
  await nothingShown()

  // Released anywhere, it hides again
  await accountLine(page, "Phone").getByRole("button").hover()
  await page.mouse.down()
  await expect(accountLine(page, "Phone", user.phoneNumber)).toBeVisible()
  await expect(accountLine(page, "Email", DOTS)).toBeVisible()
  await page.mouse.move(1, 1)
  await page.mouse.up()
  await expect(accountLine(page, "Phone", DOTS)).toBeVisible()
  await nothingShown()

  // In a sentence too
  await playfulButton(page, "Change email").click()
  await page.getByLabel("New email").fill(`new-${emailOf(user)}`)
  await playfulButton(page, "Send the link").click()
  await expect(page.getByText(`We sent a link to ${DOTS}. ${DOTS} stays`)).toBeVisible()
  await nothingShown()
  await page.context().close()
})

test("the name of the added Google account is refused as a nickname", async ({ browser }) => {
  const { page, user } = await start(browser, "hugo")
  await useNewGoogleAccount(await openGoogle(page, "Add Google"), googleOf(user), "hugoreal")
  await page.getByText("Google added.").waitFor()
  await leaveAccount(page)
  await (await openNickname(page)).fill("hugoreal")
  await saveNickname(page).click()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Choose something other than your Google name.",
  )
  expect((await accountOf(user.uid))?.displayName).toBe("hugo")
  await page.context().close()
})

test("the nickname is changed in a window over My profile, which gets the focus back", async ({
  browser,
}) => {
  test.skip(!isNewLook, "it is changed on the home page in today's look")
  for (const [name, newName, size] of [
    ["ines", "inesita", { width: 390, height: 797 }],
    ["ivan", "ivanka", { width: 1280, height: 800 }],
  ] as const) {
    const { page, user } = await start(browser, name, { hasPhone: false })
    await page.setViewportSize(size)
    await leaveAccount(page)
    const field: Locator = await openNickname(page)
    await expect(field).toBeFocused()
    await expect(field).toHaveValue(name)
    await field.fill("x")
    await saveNickname(page).click()
    await expect(page.getByRole("alert")).toHaveText("Error: At least 2 characters")

    // Only the window on top closes
    await page.keyboard.press("Escape")
    await expect(field).toHaveCount(0)
    await expect(screen(page, "My profile")).toBeVisible()
    await expect(playfulButton(page, "Edit your nickname")).toBeFocused()

    await (await openNickname(page)).fill(newName)
    await saveNickname(page).click()
    await expect(field).toHaveCount(0)
    await expect(page.locator(".nick-box")).toHaveText(newName)
    expect((await accountOf(user.uid))?.displayName).toBe(newName)
    await playfulButton(page, hasMenuBar(page) ? "Close" : "Back").click()
    await expect(screen(page, "My profile")).toHaveCount(0)
    await expectNickname(page, newName)
    await page.context().close()
  }
})

test("a step of the account's page goes on when a tablet is turned", async ({ browser }) => {
  const { page } = await start(browser, "tess")
  await playfulButton(page, "Change email").click()
  const newEmail: Locator = page.getByLabel("New email", { exact: true })
  await newEmail.fill("tess@example.org")
  for (const size of [
    { width: 820, height: 1180 },
    { width: 1180, height: 820 },
  ]) {
    await page.setViewportSize(size)
    await expect(newEmail).toBeInViewport()
    await expect(newEmail).toHaveValue("tess@example.org")
  }
  await page.context().close()
})

test("a closed or blocked Google window says so, and can be opened again", async ({ browser }) => {
  const { page, user } = await start(browser, "iris")
  await (await openGoogle(page, "Add Google")).close()
  await expect(playfulButton(page, "Add Google")).toBeEnabled()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: The Google window was closed before the end. Try again.",
    { timeout: 20_000 },
  )
  await page.evaluate(() => {
    const open: typeof window.open = window.open
    window.open = () => {
      window.open = open
      return null
    }
  })
  await playfulButton(page, "Add Google").click()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Your browser blocked the Google window. Try again.",
  )

  // A window left open doesn't block the page: the next one is followed
  await openGoogle(page, "Add Google")
  await useNewGoogleAccount(await openGoogle(page, "Add Google"), googleOf(user))
  await page.getByText("Google added.").waitFor()
  await expect(page.getByRole("alert")).toHaveCount(0)
  await page.context().close()
})

test("when Firebase wants a recent sign-in, a code by SMS is enough to add Google", async ({
  browser,
}) => {
  const { page, user } = await start(browser, "jack")
  await page.route(
    "**/accounts:signInWithIdp*",
    (route: Route) => route.fulfill(authError("CREDENTIAL_TOO_OLD_LOGIN_AGAIN")),
    { times: 1 },
  )
  await useNewGoogleAccount(await openGoogle(page, "Add Google"), googleOf(user))
  await expect(screen(page, "Confirm it's you")).toBeFocused()
  await expectFitsSmallPhones(page)
  const code: string = await sendSmsCode(page, user)
  await pinBoxes(page).first().click()
  await page.keyboard.type(code)
  await playfulButton(page, "Confirm").click()
  await page.getByText('Now tap "Add Google" again.').waitFor()
  await useNewGoogleAccount(await openGoogle(page, "Add Google"), googleOf(user))
  await page.getByText("Google added.").waitFor()
  await page.context().close()
})

// ---- A Google account that another account has ----

const GAMES: Partial<MergeGames> = {
  thisAccount: { games: 3, unfinishedGames: 0 },
  otherAccount: { games: 1, unfinishedGames: 0 },
}
const USED: string = "This Google account is already used"

test("a Google account with its own account is merged, then added without another window", async ({
  browser,
}) => {
  const { page, user } = await start(browser, "kira")
  const other: TestUser = await createEmailUser("otto", { usesGoogle: true })
  await setMergePreview(GAMES)
  await chooseGoogleAccount(await openGoogle(page, "Add Google"), emailOf(other))
  await expect(screen(page, USED)).toBeFocused()
  await expect(page.getByLabel("Password")).toHaveCount(0)
  await expectFitsSmallPhones(page)

  // Another Google account isn't the one to add
  await useNewGoogleAccount(await openGoogle(page), `not-${emailOf(other)}`)
  await expect(page.getByRole("alert")).toHaveText(
    `Error: That Google account uses another email. Choose ${emailOf(other)}.`,
  )
  // Going back changes nothing
  await link(page, "Back").click()
  await screen(page, TITLE).waitFor()
  expect(await accountOf(other.uid)).toBeDefined()

  await chooseGoogleAccount(await openGoogle(page, "Add Google"), emailOf(other))
  await screen(page, USED).waitFor()
  await chooseGoogleAccount(await openGoogle(page), emailOf(other))
  await screen(page, "Put your two accounts together?").waitFor()
  await expect(page.getByText(`Account of ${emailOf(other)}: 1 game`)).toBeVisible()
  await expect(page.getByText(`your phone number, ${emailOf(user)} or Google.`)).toBeVisible()
  await expectFitsSmallPhones(page)
  await playfulButton(page, "Merge").click()

  await page.getByText("Your accounts are merged, and Google is added.").waitFor()
  await expect(accountLine(page, "Google", emailOf(other))).toBeVisible()
  expect(await accountOf(other.uid)).toBeUndefined()
  expect(await providersOf(user)).toEqual(["google.com", "password", "phone"])
  expect(await accountOf(user.uid)).toMatchObject({ email: emailOf(user), displayName: "kira" })
  const calls: any[] = (await apiCalls()).filter(({ endpoint }) => endpoint === "mergeAccounts")
  expect(calls.map(({ uid, body }) => ({ uid, keep: body.keep }))).toEqual([
    { uid: user.uid, keep: "both" },
  ])
  await page.context().close()
})

test("Google is added by hand when the connection drops after the merge", async ({ browser }) => {
  const { page, user } = await start(browser, "liam")
  const other: TestUser = await createEmailUser("otto", { usesGoogle: true })
  await chooseGoogleAccount(await openGoogle(page, "Add Google"), emailOf(other))
  await chooseGoogleAccount(await openGoogle(page), emailOf(other))
  await screen(page, "Put your two accounts together?").waitFor()
  await page.route("**/accounts:signInWithIdp*", (route: Route) => route.abort(), { times: 1 })
  await playfulButton(page, "Merge").click()
  await expect(page.getByRole("status")).toHaveText("Your games are together.")
  await expect(page.getByRole("alert")).toHaveText(
    'Error: Google isn\'t added yet. Tap "Add Google" again.',
  )
  await useNewGoogleAccount(await openGoogle(page, "Add Google"), emailOf(other))
  await page.getByText("Google added.").waitFor()
  expect(await providersOf(user)).toEqual(["google.com", "password", "phone"])
  await page.context().close()
})

test("the email of a Google account can belong to an account with a password", async ({
  browser,
}) => {
  const { page, user } = await start(browser, "maya")
  const other: TestUser = await createEmailUser("otto", { hasPhone: true })
  // Nothing to verify: this account keeps its own email
  await updateUser(other, { emailVerified: false })
  await useNewGoogleAccount(await openGoogle(page, "Add Google"), emailOf(other))
  await expect(screen(page, "This email already has an account")).toBeFocused()
  await expectFitsSmallPhones(page)
  await page.getByLabel(`Password of ${emailOf(other)}`).fill(PASSWORD)
  await playfulButton(page, "Continue").click()
  await playfulButton(page, "Yes, it's mine").click()
  await playfulButton(page, "Merge").click()
  await page.getByText("Your accounts are merged, and Google is added.").waitFor()
  expect(await accountOf(other.uid)).toBeUndefined()
  expect(await providersOf(user)).toEqual(["google.com", "password", "phone"])
  await page.context().close()
})

for (const keep of ["phone", "other"]) {
  test(`after a shared game, the ${keep} account can be kept`, async ({ browser }) => {
    const { page, user } = await start(browser, "nina")
    const other: TestUser = await createEmailUser("otto", { usesGoogle: true })
    // Another nickname than the Google name, or the app asks for one
    await updateUser(other, { displayName: "ottokar" })
    await enterGame(page, "700300", PATH)
    await setMergePreview({ ...GAMES, sharedGames: 1 })
    await chooseGoogleAccount(await openGoogle(page, "Add Google"), emailOf(other))
    await chooseGoogleAccount(await openGoogle(page), emailOf(other))
    await playfulButton(page, `Keep ${keep} account`).click()
    if (keep === "phone") {
      await screen(page, "Delete the other account?").waitFor()
    } else {
      await screen(page, "Delete your phone account?").waitFor()
      await expect(page.getByText(`Your phone number and ${emailOf(user)} won't`)).toBeVisible()
    }
    await expectFitsSmallPhones(page)
    await playfulButton(page, "Delete and continue").click()

    await screen(page, TITLE).waitFor()
    await expect(accountLine(page, "Google", emailOf(other))).toBeVisible()
    if (keep === "phone") {
      await expect(page.getByRole("status")).toHaveText("Google added.")
      expect(await accountOf(other.uid)).toBeUndefined()
      expect(await providersOf(user)).toEqual(["google.com", "password", "phone"])
    } else {
      await expect(accountLine(page, "Phone")).toHaveCount(0)
      // It has no password, which another email would need
      await expect(accountLine(page, "Email", emailOf(other))).toBeVisible()
      await expect(playfulButton(page, "Change email")).toHaveCount(0)
      await expect(playfulButton(page, "Reset password")).toHaveCount(0)
      expect(await accountOf(user.uid)).toBeUndefined()
      expect(await page.evaluate(() => localStorage.getItem("gameCode"))).toBeNull()
      await leaveAccount(page)
      await expectNickname(page, "ottokar")
    }
    await page.context().close()
  })
}

test("without a phone number, a used Google account comes with an explanation", async ({
  browser,
}) => {
  const { page, user } = await start(browser, "olga", { hasPhone: false })
  const other: TestUser = await createEmailUser("otto", { usesGoogle: true })
  await expect(accountLine(page, "Phone")).toHaveCount(0)
  await chooseGoogleAccount(await openGoogle(page, "Add Google"), emailOf(other))
  await expect(page.getByRole("alert")).toHaveText(
    "Error: That Google account already has its own Secret Hitler account. If you used your phone number before, sign in with it, then add Google here.",
  )
  await expectFitsSmallPhones(page)
  expect(await providersOf(user)).toEqual(["password"])
  expect(await accountOf(other.uid)).toBeDefined()
  await page.context().close()
})

test("Google added in another tab isn't taken for someone else's", async ({ browser }) => {
  const { page, user } = await start(browser, "paul")
  // Opened first: this tab soon notices what the other one added, and has no button any more
  const googleWindow: Page = await openGoogle(page, "Add Google")
  const tab: Page = await page.context().newPage()
  await tab.goto(PATH)
  await useNewGoogleAccount(await openGoogle(tab, "Add Google"), googleOf(user))
  await tab.getByText("Google added.").waitFor()
  await googleWindow.reload()
  await chooseGoogleAccount(googleWindow, googleOf(user))
  await page.getByText("Google added.").waitFor()
  await expect(accountLine(page, "Google", googleOf(user))).toBeVisible()
  await page.context().close()
})

// ---- Verifying the email with Google ----

test("Google verifies the same email, and a join link goes on", async ({ browser }) => {
  const user: TestUser = await createPhoneUser("rita")
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user, "/join/700301")
  await typeEmail(page, emailOf(user))
  await screen(page, "Verify your email").waitFor()
  await useNewGoogleAccount(await openGoogle(page, "Verify with Google"), emailOf(user))
  await expect(screen(page, "Email verified")).toBeFocused()
  // Google was added to the new account, which is gone. It opens a verified email's account anyway.
  expect(await providersOf(user)).toEqual(["password", "phone"])
  expect(await accountOf(user.uid)).toMatchObject({
    email: emailOf(user),
    emailVerified: true,
    displayName: "rita",
    phoneNumber: user.phoneNumber,
  })
  await playfulButton(page, "Continue").click()
  await expect
    .poll(async () => (await apiCalls()).find(({ endpoint }) => endpoint === "joinGame")?.body.code)
    .toBe("700301")
  await page.context().close()
})

test("another Google account doesn't verify the email, and isn't added", async ({ browser }) => {
  const user: TestUser = await createPhoneUser("sven")
  const other: TestUser = await createEmailUser("otto", { usesGoogle: true })
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user)
  await typeEmail(page, emailOf(user))
  await screen(page, "Verify your email").waitFor()

  await useNewGoogleAccount(await openGoogle(page, "Verify with Google"), googleOf(user))
  const otherEmail: string = `Error: That Google account uses another email. Choose ${emailOf(
    user,
  )}, or open the link we sent.`
  await expect(page.getByRole("alert")).toHaveText(otherEmail)
  await expect.poll(() => newAccountProviders(user)).toEqual(["password"])
  await expectNoEmail(user)
  await expectFitsSmallPhones(page, link(page, "Sign out"))

  await chooseGoogleAccount(await openGoogle(page, "Verify with Google"), emailOf(other))
  await expect(page.getByRole("alert")).toHaveText(
    "Error: This Google account already has its own Secret Hitler account. Open the link we sent instead.",
  )

  // The link still works, and so does another email
  await playfulButton(page, "Use another email").click()
  await screen(page, "Add your email").waitFor()
  await typeEmail(page, googleOf(user))
  await openVerificationLink(googleOf(user))
  await playfulButton(page, "I've verified my email").click()
  await confirmEmail(page, googleOf(user))
  await screen(page, "Email verified").waitFor()
  await page.context().close()
})

test("a wrong Google account left by a lost connection is taken off by the next try", async ({
  browser,
}) => {
  const user: TestUser = await createPhoneUser("uma")
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user)
  await typeEmail(page, emailOf(user))
  await screen(page, "Verify your email").waitFor()

  await page.route("**/accounts:update*", (route: Route) => route.abort(), { times: 1 })
  await useNewGoogleAccount(await openGoogle(page, "Verify with Google"), googleOf(user))
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Couldn't connect. Check your connection.",
  )
  expect(await newAccountProviders(user)).toEqual(["google.com", "password"])

  await chooseGoogleAccount(await openGoogle(page, "Verify with Google"), googleOf(user))
  await expect(page.getByRole("alert")).toContainText("That Google account uses another email.")
  expect(await newAccountProviders(user)).toEqual(["password"])
  expect(await providersOf(user)).toEqual(["phone"])
  await page.context().close()
})

test("a wrong address noticed after its verification can be changed at once", async ({
  browser,
}) => {
  const user: TestUser = await createPhoneUser("tess")
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user, "/join/700302")
  await typeEmail(page, emailOf(user))
  await screen(page, "Verify your email").waitFor()
  await openVerificationLink(emailOf(user))
  await playfulButton(page, "I've verified my email").click()
  await confirmEmail(page, emailOf(user))
  await screen(page, "Email verified").waitFor()
  const change: Locator = link(page, `Not your address? Change it in ${ACCOUNT_PAGE}.`)
  await expectFitsSmallPhones(page, change)
  await change.click()
  await screen(page, TITLE).waitFor()
  await playfulButton(page, "Change email").waitFor()
  expect((await apiCalls()).filter(({ endpoint }) => endpoint === "joinGame")).toEqual([])
  await page.context().close()
})

// ---- Changing the email ----

test("the email changes once the link sent to the new one is opened", async ({ browser }) => {
  const { page, user } = await start(browser, "umma")
  const newEmail: string = `new-${emailOf(user)}`
  await playfulButton(page, "Change email").click()
  await expect(screen(page, "Change email")).toBeFocused()
  await expectFitsSmallPhones(page)
  const field: Locator = page.getByLabel("New email")
  await field.fill("not an email")
  await playfulButton(page, "Send the link").click()
  await expect(page.getByRole("alert")).toHaveText("Error: Enter a valid email.")
  await field.fill(emailOf(user).toUpperCase())
  await playfulButton(page, "Send the link").click()
  await expect(page.getByRole("alert")).toHaveText("Error: That's already your email.")

  await field.fill(` ${newEmail}`)
  await playfulButton(page, "Send the link").click()
  await expect(
    page.getByText(`We sent a link to ${newEmail}. ${emailOf(user)} stays`),
  ).toBeVisible()
  await expectFitsSmallPhones(page)
  expect((await accountOf(user.uid))?.email).toBe(emailOf(user))

  await openVerificationLink(emailOf(user), "VERIFY_AND_CHANGE_EMAIL")
  await comeBack(page)
  await expect(screen(page, TITLE)).toBeFocused()
  await expect(page.getByRole("status")).toHaveText("Email changed.")
  await expect(accountLine(page, "Email", newEmail)).toBeVisible()
  expect(await accountOf(user.uid)).toMatchObject({
    email: newEmail,
    emailVerified: true,
    displayName: "umma",
    phoneNumber: user.phoneNumber,
  })
  await page.context().close()
})

test("a session that ends with the change says which email to sign in with", async ({
  browser,
}) => {
  const { page, user } = await start(browser, "vito")
  const newEmail: string = `new-${emailOf(user)}`
  await playfulButton(page, "Change email").click()
  await page.getByLabel("New email").fill(newEmail)
  await playfulButton(page, "Send the link").click()
  await page.getByText(`We sent a link to ${newEmail}.`).waitFor()
  await openVerificationLink(emailOf(user), "VERIFY_AND_CHANGE_EMAIL")
  // Unlike Firebase, the emulator doesn't end the sessions by itself. It counts in whole seconds.
  await sleep(1100)
  await updateUser(user, { validSince: String(Math.floor(Date.now() / 1000)) })
  await comeBack(page)
  await page.waitForURL("**/login")
  await expect(page.getByText(`sign in with ${newEmail}.`)).toBeVisible()
  await page.getByLabel("Email", { exact: true }).fill(newEmail)
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD)
  await playfulButton(page, "Sign in").click()
  await expectNickname(page, "vito")
  await page.context().close()
})

test("a player in a game is warned before their email changes, and a code by SMS can be asked", async ({
  browser,
}) => {
  const { page, user } = await start(browser, "walt")
  await setGamesForSelf([recentGame()])
  await playfulButton(page, "Change email").click()
  await page.getByLabel("New email").fill(`new-${emailOf(user)}`)
  await playfulButton(page, "Send the link").click()
  await expect(screen(page, "You're in a game")).toBeFocused()
  expect(await latestEmailLink(emailOf(user), "VERIFY_AND_CHANGE_EMAIL")).toBeUndefined()

  await page.route(
    "**/accounts:sendOobCode*",
    (route: Route) => route.fulfill(authError("CREDENTIAL_TOO_OLD_LOGIN_AGAIN")),
    { times: 1 },
  )
  await link(page, "I'm not playing it any more").click()
  await screen(page, "Confirm it's you").waitFor()
  const code: string = await sendSmsCode(page, user)
  await pinBoxes(page).first().click()
  await page.keyboard.type(code)
  await playfulButton(page, "Confirm").click()
  await page.getByText("We sent a link to").waitFor()
  await page.context().close()
})

// ---- Changing the password ----

const NEW_PASSWORD: string = "another-password"

test("a link to the account's own email changes the password", async ({ browser }) => {
  const { page, user } = await start(browser, "wren")
  await page.clock.install()
  await playfulButton(page, "Reset password").click()
  await expect(screen(page, "Reset password")).toBeFocused()
  await expect(page.getByText(`We sent a link to ${emailOf(user)}.`)).toBeVisible()
  await expect(page.getByRole("status")).toHaveText("Sent. You can send another in 30 seconds.")
  await expectFitsSmallPhones(page)
  const firstLink: string | undefined = await latestEmailLink(emailOf(user), "PASSWORD_RESET")
  expect(firstLink).toBeDefined()

  // Going back doesn't get around the wait
  await expect(playfulButton(page, "Send again")).toBeDisabled()
  await playfulButton(page, "Back").click()
  await playfulButton(page, "Reset password").click()
  await expect(playfulButton(page, "Send again")).toBeDisabled()
  expect(await latestEmailLink(emailOf(user), "PASSWORD_RESET")).toBe(firstLink)
  await page.clock.fastForward(30_000)
  await playfulButton(page, "Send again").click()
  await expect(playfulButton(page, "Send again")).toBeDisabled()
  const link: string | undefined = await latestEmailLink(emailOf(user), "PASSWORD_RESET")
  expect(link).not.toBe(firstLink)

  // The emulator ends the sessions that started before the second in which a password changes
  await sleep(1100)
  expect((await fetch(`${link}&newPassword=${NEW_PASSWORD}`)).ok).toBe(true)
  await comeBack(page)
  await page.waitForURL("**/login")
  await expect(page.getByText("sign in with your new password.")).toBeVisible()
  await page.getByLabel("Email", { exact: true }).fill(emailOf(user))
  await page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD)
  await playfulButton(page, "Sign in").click()
  // Straight home: they asked from inside the account, so its phone number is theirs
  await expectNickname(page, "wren")
  expect(await providersOf(user)).toEqual(["password", "phone"])
  await page.context().close()
})

test("a player in a game is warned before a link for a new password is sent", async ({
  browser,
}) => {
  const { page, user } = await start(browser, "wade")
  const sentLink: () => Promise<string | undefined> = () =>
    latestEmailLink(emailOf(user), "PASSWORD_RESET")
  // The wins come from the same list of games: they mustn't be what fails
  await expect(page.locator(".shimmer")).toHaveCount(0)
  await failApi("getGamesForSelf", 500, undefined, { times: 1 })
  await playfulButton(page, "Reset password").click()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Couldn't check whether you're in a game. If you aren't, tap again to go on.",
  )
  expect(await sentLink()).toBeUndefined()

  await setGamesForSelf([recentGame()])
  await playfulButton(page, "Reset password").click()
  await expect(screen(page, "You're in a game")).toBeFocused()
  await expect(page.getByText("changing your password now can sign out")).toBeVisible()
  expect(await sentLink()).toBeUndefined()
  await link(page, "I'm not playing it any more").click()
  await expect(screen(page, "Reset password")).toBeFocused()
  expect(await sentLink()).toBeDefined()
  await page.context().close()
})

// ---- Who sees the page ----

test("without a verified email, the page starts with it, and signed out with the login", async ({
  browser,
}) => {
  const page: Page = await (await browser.newContext()).newPage()
  await page.goto(PATH)
  await page.waitForURL("**/login")
  await signIn(page, await createPhoneUser("xeno"))
  await page.goto(PATH)
  await screen(page, "Add your email").waitFor()
  await page.context().close()
})

test("the home menu has every line of the account, and no nickname", async ({ browser }) => {
  const { page } = await start(browser, "zoe")
  // On a computer, the new look has no menu to open
  if (isNewLook) await page.setViewportSize({ width: 390, height: 797 })
  await leaveAccount(page)
  await openMenu(page)
  const menu: Locator = playfulButton(page, "Sign out").locator("..")
  // A playful button has its text twice, and a divider none
  await expect(menu.locator("> *")).toHaveText(
    isNewLook
      ? [
          "My profile",
          "",
          "Streamer mode",
          "New design (beta)",
          "",
          "How to play",
          "Account settings",
          "Sign out",
        ]
      : [
          /Game history/,
          /Streamer mode: off/,
          /New design \(beta\)/,
          /^$/,
          /How to play/,
          /^$/,
          /My account/,
          /Sign out/,
        ],
  )
  await page.context().close()
})

test("My profile leads to the game history, and only exists in the new look", async ({
  browser,
}) => {
  await setGamesForSelf([recentGame()])
  const { page } = await start(browser, "wade")
  await page.goto("/profile")
  if (!isNewLook) {
    await page.waitForURL("**/account")
    await screen(page, TITLE).waitFor()
  } else {
    for (const size of [
      { width: 390, height: 797 },
      { width: 1280, height: 800 },
    ]) {
      await page.goto("/profile")
      await page.setViewportSize(size)
      await expect(screen(page, "My profile")).toBeVisible()
      // The email and what goes with it are in the other page
      await expect(accountLine(page, "Email")).toHaveCount(0)
      await playfulButton(page, "Show game history").click()
      await page.waitForURL("**/history")
    }
  }
  await page.context().close()
})

test("on small phones, the page and the home menu show their last button", async ({ browser }) => {
  const { page } = await start(browser, "yann")
  // On a computer, the new look has no menu to open
  if (isNewLook) await page.setViewportSize({ width: 390, height: 797 })
  await expectFitsSmallPhones(page)
  await leaveAccount(page)
  await openMenu(page)
  for (const [width, height] of [
    [320, 454],
    [360, 640],
    [375, 553],
    [390, 645],
  ]) {
    await page.setViewportSize({ width, height })
    await playfulButton(page, "How to play").hover()
    await page.mouse.wheel(0, -5000)
    const first: Locator = isNewLook ? playfulButton(page, "My profile") : streamerMode(page, "off")
    await expect(first).toBeInViewport({ ratio: 1 })
    await page.mouse.wheel(0, 5000)
    await expect(playfulButton(page, "Sign out")).toBeInViewport({ ratio: 1 })
  }
  await page.context().close()
})
