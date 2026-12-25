import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  ALICE,
  BOB,
  createUsers,
  db,
  emailOf,
  enterGame,
  expectFitsSmallPhones,
  gameInProgress,
  latestEmailLink,
  PASSWORD,
  phoneLink,
  pinBoxes,
  playfulButton,
  requestSmsCode,
  resetApi,
  sendSmsCode,
  signIn,
  type TestUser,
} from "./helpers"

/*
 * The login page and the phone form. No page shows that form to a signed-in player when they want
 * it, so those tests add it to the home page themselves, loading it from the dev server like the
 * app does. Google and new accounts are in
 * login.spec.ts, and the screens that ask for an email in email-gate.spec.ts.
 */

async function newPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage()
}

/** Shows the phone form over the page. It counts its "confirmed" events in data-confirmed. */
async function openPhoneForm(page: Page, confirming: boolean): Promise<Locator> {
  await page.addScriptTag({
    type: "module",
    content: `
      import PhoneSignIn from "/src/lib/components/PhoneSignIn.svelte"
      const target = document.createElement("div")
      target.id = "phone-form"
      target.dataset.confirmed = "0"
      target.style.cssText = "position:fixed;inset:0;z-index:9999;background:#141414"
      document.body.append(target)
      const form = new PhoneSignIn({ target, props: { confirming: ${confirming} } })
      form.$on("confirmed", () => {
        target.dataset.confirmed = String(Number(target.dataset.confirmed) + 1)
      })
      window.closePhoneForm = () => form.$destroy()
    `,
  })
  const form: Locator = page.locator("#phone-form")
  await playfulButton(form, "Send OTP").waitFor()
  return form
}

async function typeCode(page: Page, code: string): Promise<void> {
  await pinBoxes(page).first().click()
  await page.keyboard.type(code)
}

const savedGame: (page: Page) => Promise<string | null> = (page) =>
  page.evaluate(() => localStorage.getItem("gameCode"))

test.beforeEach(async () => {
  await resetApi()
})

const field: (page: Page, label: string) => Locator = (page, label) =>
  page.getByLabel(label, { exact: true })

test("on small phones, the login screens scroll down to their last button", async ({ browser }) => {
  const page: Page = await newPage(browser)
  await page.goto("/login")
  const about: Locator = page.getByRole("button", { name: "About this game", exact: true })
  await about.waitFor()
  await expectFitsSmallPhones(page, about)

  const back: Locator = playfulButton(page, "Back")
  await playfulButton(page, "Continue with email").click()
  await expectFitsSmallPhones(page, back)
  await page.getByRole("button", { name: "Forgot password?" }).click()
  await expectFitsSmallPhones(page, back)
  await back.click()
  await page.getByRole("button", { name: "Create account", exact: true }).click()
  await expectFitsSmallPhones(page, phoneLink(page))

  await requestSmsCode(page, BOB)
  await expectFitsSmallPhones(page, back)
  await back.click()
  await about.waitFor()
  await page.context().close()
})

test("a player signs in with their email, after a wrong password", async ({ browser }) => {
  const page: Page = await newPage(browser)
  await page.goto("/login")
  await playfulButton(page, "Continue with email").click()
  await expect(page.getByRole("heading", { name: "Sign in with email" })).toBeFocused()
  await field(page, "Email").fill(emailOf(BOB))
  await field(page, "Password").fill("not-the-password")
  await playfulButton(page, "Sign in").click()
  await expect(page.getByRole("alert")).toHaveText(
    "Error: Wrong email or password. If you used Google with this email, continue with Google.",
  )

  await field(page, "Password").fill(PASSWORD)
  await field(page, "Password").press("Enter")
  await expect(page.locator("#nickname")).toHaveValue("bob")
  await page.context().close()
})

test("a forgotten password can be replaced, and nobody learns which emails have an account", async ({
  browser,
}) => {
  const user: TestUser = { uid: "forgetful-uid", name: "gina", phoneNumber: "+15550000014" }
  await createUsers([user])
  const page: Page = await newPage(browser)
  await page.goto("/login")
  await playfulButton(page, "Continue with email").click()

  for (const email of ["nobody@example.com", emailOf(user)]) {
    await field(page, "Email").fill(email)
    await page.getByRole("button", { name: "Forgot password?" }).click()
    await expect(page.getByRole("heading", { name: "Forgot password" })).toBeFocused()
    // Already typed on the screen before
    await expect(field(page, "Email")).toHaveValue(email)
    await playfulButton(page, "Send reset link").click()
    await expect(page.getByRole("status")).toHaveText(
      "If this email has an account, a link is on its way. Check your spam folder too.",
    )
    await playfulButton(page, "Back").click()
  }

  const link: string | undefined = await latestEmailLink(emailOf(user), "PASSWORD_RESET")
  expect((await fetch(`${link}&newPassword=another-password`)).ok).toBe(true)
  await field(page, "Password").fill("another-password")
  await playfulButton(page, "Sign in").click()
  // See merge.spec.ts for the other answer
  await playfulButton(page, "Yes, it's mine").click()
  await expect(page.locator("#nickname")).toHaveValue("gina")
  await page.context().close()
})

test("screen readers are told about the next screen and about errors", async ({ browser }) => {
  const page: Page = await newPage(browser)
  const code: string = await requestSmsCode(page, BOB)
  await expect(
    page.getByRole("heading", { level: 1, name: `Enter OTP for ${BOB.phoneNumber}` }),
  ).toBeFocused()

  await typeCode(page, code.slice(0, -1) + (code.endsWith("0") ? "1" : "0"))
  await playfulButton(page, "Sign in").click()
  await expect(page.getByRole("alert")).toHaveText("Error: Invalid OTP")
  await page.context().close()
})

test("changing account without signing out forgets the saved game", async ({ browser }) => {
  const page: Page = await newPage(browser)
  await signIn(page, ALICE)
  // The database would soon refuse alice's game to bob, and the app would leave it. A slow one
  // doesn't say anything yet.
  await page.routeWebSocket(/:9000\//, () => undefined)
  await page.route(/:9000\//, (route) => route.abort())
  const code: string = "700080"
  await enterGame(page, code, "/")
  const nickname: Locator = page.locator("#nickname")
  await expect(nickname).toHaveValue("alice")
  expect(await savedGame(page)).toBe(code)

  const form: Locator = await openPhoneForm(page, false)
  await form.locator('input[type="tel"]').fill(BOB.phoneNumber)
  await typeCode(page, await sendSmsCode(form, BOB))
  await playfulButton(form, "Sign in").click()
  await expect(nickname).toHaveValue("bob")
  expect(await savedGame(page)).toBeNull()
  await page.context().close()
})

test("a tab that was asleep while the account changed keeps the new player's game", async ({
  browser,
}) => {
  const sleepingTab: Page = await newPage(browser)
  await signIn(sleepingTab, ALICE)
  await expect(sleepingTab.locator("#nickname")).toHaveValue("alice")
  // Nothing runs in a tab that waits for a synchronous request
  let wakeUp: () => void = () => undefined
  const awake: Promise<void> = new Promise((resolve) => (wakeUp = resolve))
  await sleepingTab.route("**/sleep", async (route) => {
    await awake
    await route.fulfill({ body: "" })
  })
  const asleep: Promise<unknown> = sleepingTab.waitForRequest("**/sleep")
  await sleepingTab.evaluate(() => {
    setTimeout(() => {
      const request: XMLHttpRequest = new XMLHttpRequest()
      request.open("GET", "/sleep", false)
      request.send()
    })
  })
  await asleep

  const tab: Page = await sleepingTab.context().newPage()
  await tab.goto("/logout")
  await tab.waitForURL("**/login")
  await signIn(tab, BOB)
  const code: string = "700082"
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  await enterGame(tab, code, "/gameplay")

  wakeUp()
  await expect(sleepingTab.locator("#nickname")).toHaveValue("bob")
  expect(await savedGame(tab)).toBe(code)
  await tab.context().close()
})

test("a signed-in player can confirm it's them with a code, and stays in their game", async ({
  browser,
}) => {
  const page: Page = await newPage(browser)
  await signIn(page, ALICE)
  const code: string = "700081"
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  await enterGame(page, code, "/")
  await expect(page.locator("#nickname")).toHaveValue("alice")

  const form: Locator = await openPhoneForm(page, true)
  await expect(form.getByRole("heading", { name: "Confirm it's you" })).toBeFocused()
  await expect(form.getByText(`We'll text a code to ${ALICE.phoneNumber}.`)).toBeVisible()
  // Always the player's own number
  await expect(form.locator('input[type="tel"]')).toHaveCount(0)
  await typeCode(page, await sendSmsCode(form, ALICE))
  await expect(form).toHaveAttribute("data-confirmed", "0")
  await playfulButton(form, "Confirm").click()
  await expect(form).toHaveAttribute("data-confirmed", "1")
  expect(await savedGame(page)).toBe(code)

  // Closed and opened again, it works again
  await page.evaluate(() => {
    ;(window as unknown as { closePhoneForm: () => void }).closePhoneForm()
    document.getElementById("phone-form")?.remove()
  })
  const secondForm: Locator = await openPhoneForm(page, true)
  await sendSmsCode(secondForm, ALICE)
  await expect(page.locator("#nickname")).toHaveValue("alice")
  await page.context().close()
})
