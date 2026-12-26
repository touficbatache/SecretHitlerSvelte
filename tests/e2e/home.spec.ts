import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  ALICE,
  apiCalls,
  createUsers,
  emailOf,
  isNewLook,
  openMenu,
  PASSWORD,
  phoneLink,
  playfulButton,
  resetApi,
  screen,
  signIn,
  streamerMode,
  type TestUser,
} from "./helpers"

/*
 * The home page signed out, and signing in from it: the player goes on to what they chose.
 */

const pathOf: (page: Page) => string = (page) => {
  const { pathname, search } = new URL(page.url())
  return pathname + search
}
const pitch: (page: Page) => Locator = (page) => page.getByText("From 5 to 10 players")

async function visit(browser: Browser, options: Record<string, unknown> = {}): Promise<Page> {
  const page: Page = await (await browser.newContext(options)).newPage()
  await page.goto("/")
  await pitch(page).waitFor()
  return page
}

async function typePassword(page: Page, user: TestUser): Promise<void> {
  await page.getByLabel("Email", { exact: true }).fill(emailOf(user))
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD)
  await page.getByLabel("Password", { exact: true }).press("Enter")
}

const createCalls: () => Promise<number> = async () =>
  (await apiCalls()).filter(({ endpoint }) => endpoint === "newGame").length

test.beforeEach(async () => {
  await resetApi()
})

test("Create game asks to sign in first, then creates the game", async ({ browser }) => {
  const page: Page = await visit(browser)
  expect(pathOf(page)).toBe("/")
  await playfulButton(page, "Create game").click()
  await expect(screen(page, "Sign in to create a game")).toBeFocused()
  expect(pathOf(page)).toBe("/login?next=/createGame")
  expect(await createCalls()).toBe(0)
  await typePassword(page, ALICE)
  await expect.poll(createCalls).toBe(1)
  await page.context().close()
})

test("Join game asks to sign in before it asks for a code, whichever way they sign in", async ({
  browser,
}) => {
  const page: Page = await visit(browser)
  await playfulButton(page, "Join game").click()
  await expect(screen(page, "Sign in to join a game")).toBeFocused()
  // Other ways keep what was chosen, and Back returns to it
  await page.getByRole("button", { name: "Create account", exact: true }).click()
  await expect(screen(page, "Create an account")).toBeFocused()
  await playfulButton(page, "Back").click()
  await expect(screen(page, "Sign in to join a game")).toBeFocused()
  await page.context().close()

  const other: Page = await visit(browser)
  await signIn(other, ALICE, "/joinGame")
  await other.waitForURL("**/joinGame")
  await expect(other.locator('input[inputmode="numeric"]').first()).toBeVisible()
  await other.context().close()
})

test("a new player chooses a nickname before the game is created", async ({ browser }) => {
  const newcomer: TestUser = { uid: "home-newcomer-uid", phoneNumber: "+15550000071" }
  await createUsers([newcomer])
  const page: Page = await visit(browser)
  await playfulButton(page, "Create game").click()
  await typePassword(page, newcomer)
  await page.getByLabel("Your nickname").last().waitFor()
  expect(await createCalls()).toBe(0)
  await page.getByLabel("Your nickname").last().fill("nia")
  await playfulButton(page, "Save").click()
  await expect.poll(createCalls).toBe(1)
  await page.context().close()
})

test("the sign-in can be left for the home page, and Sign in comes back to it", async ({
  browser,
}) => {
  const page: Page = await visit(browser)
  await playfulButton(page, "Join game").click()
  await phoneLink(page).waitFor()
  await playfulButton(page, isNewLook ? "Close" : "Back").click()
  await expect(phoneLink(page)).toHaveCount(0)
  expect(pathOf(page)).toBe("/")
  if (isNewLook) {
    // The page behind is still there: the keyboard goes back to its button
    await expect(playfulButton(page, "Join game")).toBeFocused()
    await playfulButton(page, "Create game").click()
    await phoneLink(page).waitFor()
    await page.keyboard.press("Escape")
    await expect(playfulButton(page, "Create game")).toBeFocused()
  } else {
    await playfulButton(page, "Menu").click()
  }

  await playfulButton(page, "Sign in").click()
  await expect(screen(page, "Sign in")).toBeFocused()
  // The window before it has closed
  await expect(page.getByLabel("Email", { exact: true })).toHaveCount(1)
  await typePassword(page, ALICE)
  await expect(page.locator("#nickname")).toHaveValue("alice")
  expect(pathOf(page)).toBe("/")

  // Signing out stays on the home page
  await openMenu(page)
  await playfulButton(page, "Sign out").click()
  await expect(pitch(page)).toBeVisible()
  expect(pathOf(page)).toBe("/")
  await page.context().close()
})

test("signed out, the menu has nothing of an account", async ({ browser }) => {
  for (const viewport of [
    { width: 390, height: 797 },
    { width: 1280, height: 800 },
  ]) {
    const page: Page = await visit(browser, { viewport })
    if (!isNewLook || viewport.width < 900) await playfulButton(page, "Menu").click()
    await expect(playfulButton(page, "Sign in")).toBeVisible()
    await expect(playfulButton(page, "How to play")).toBeVisible()
    await expect(streamerMode(page, "off").or(streamerMode(page, "on"))).toHaveCount(0)
    for (const line of ["Game history", "My account", "Sign out", "About"]) {
      await expect(playfulButton(page, line)).toHaveCount(0)
    }
    await page.context().close()
  }
})

test("both buttons and the menu fit on every phone, signed in or not", async ({ browser }) => {
  const page: Page = await visit(browser, { viewport: { width: 390, height: 645 } })
  const check: () => Promise<void> = async () => {
    for (const [width, height] of [
      [320, 454],
      [320, 568],
      [375, 553],
      [390, 645],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      for (const button of ["Create game", "Join game", "Menu"]) {
        await expect(playfulButton(page, button)).toBeInViewport({ ratio: 1 })
        await playfulButton(page, button).click({ trial: true })
      }
    }
  }
  if (isNewLook) await check()
  await signIn(page, ALICE)
  await expect(page.locator("#nickname")).toHaveValue("alice")
  if (isNewLook) await check()
  await page.context().close()
})

test("the banners slide in, but not for people who reduce motion", async ({ browser }) => {
  test.skip(!isNewLook, "only the new look has them")
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    const page: Page = await visit(browser, {
      viewport: { width: 390, height: 797 },
      reducedMotion,
    })
    const banner: Locator = page.locator(".cloth-banner.blue")
    await expect(page.locator(".banners.waiting")).toHaveCount(0)
    const name: string = await banner.evaluate((element) => getComputedStyle(element).animationName)
    expect(name.includes("slide")).toBe(reducedMotion === "no-preference")
    await page.context().close()
  }
})
