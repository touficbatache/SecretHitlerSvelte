import {
  type APIResponse,
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test"

import { ALICE, isNewLook, openMenu, playfulButton, signIn } from "./helpers"

/*
 * Installing the app. These run in Chromium, which only pretends to be an iPhone here: whether
 * the steps match the real Share menu has to be checked on a phone.
 */

const hint: (page: Page) => Locator = (page) => page.getByText("Add to Home Screen")

test("installing: on an iPhone, the new look's button opens the steps", async ({ browser }) => {
  test.skip(!isNewLook, "the old look shows a hint instead")
  // An iPhone, then an iPad on its side, which has the layout for computers
  for (const device of ["iPhone 13", "iPad Pro 11 landscape"]) {
    const context: BrowserContext = await browser.newContext(devices[device])
    const page: Page = await context.newPage()
    await page.goto("/")
    const button: Locator = page.getByRole("button", { name: "Install app" })
    await expect(button).toBeVisible({ timeout: 60_000 })
    await expect(hint(page)).toHaveCount(0)

    await button.click()
    await expect(page.getByRole("dialog", { name: "Install app" })).toBeFocused()
    await expect(hint(page)).toBeInViewport({ ratio: 1 })
    await page.getByRole("button", { name: "Close" }).click()
    await expect(hint(page)).toHaveCount(0)
    await expect(button).toBeVisible()
    await context.close()
  }
})

test("installing: an iPhone gets a hint, until it is dismissed", async ({ browser }) => {
  test.skip(isNewLook, "the new look has a button instead")
  const context: BrowserContext = await browser.newContext(devices["iPhone 13"])
  const page: Page = await context.newPage()

  // Before signing in too: the installed app has a sign-in of its own
  await page.goto("/")
  await expect(hint(page)).toBeVisible({ timeout: 60_000 })
  await playfulButton(page, "Menu").click({ trial: true })

  await signIn(page, ALICE)
  await expect(hint(page)).toBeVisible()
  // The hint leaves the menu button free
  await page.getByRole("button", { name: "Menu" }).click()
  // This browser didn't say that it can install the app
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0)
  await page.getByRole("button", { name: "Menu" }).click()

  await page.getByRole("button", { name: "Hide this tip" }).click()
  await expect(hint(page)).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole("button", { name: "Create game" })).toBeVisible()
  await expect(hint(page)).toHaveCount(0)
  await context.close()
})

/** The browser's event, sent before the app has started: it mustn't be missed. */
async function letInstall(page: Page): Promise<void> {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const prompt: () => Promise<void> = async () => {
        document.body.dataset.installPrompts = `${
          Number(document.body.dataset.installPrompts ?? 0) + 1
        }`
      }
      dispatchEvent(
        Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt }),
      )
    })
  })
}

test("installing: on a phone, there is a button when the browser can do it", async ({ page }) => {
  await letInstall(page)
  await page.setViewportSize({ width: 390, height: 797 })
  await signIn(page, ALICE)
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible()
  await expect(hint(page)).toHaveCount(0)

  // In the new look it is beside the menu's button, and with less height only its icon shows.
  // The old look has it in the menu.
  const button: Locator = page.getByRole("button", { name: "Install app" })
  if (isNewLook) {
    await expect(button.getByText("Install app")).toBeVisible()
    await page.setViewportSize({ width: 390, height: 645 })
    await expect(button.getByText("Install app")).toBeHidden()
  } else {
    await page.getByRole("button", { name: "Menu" }).click()
  }
  await button.click()
  await expect(page.locator("body")).toHaveAttribute("data-install-prompts", "1")

  // The browser's window opens only once per event, so the button is gone
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0)
  await page.getByRole("button", { name: "Menu" }).click()
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible()
  await expect(button).toHaveCount(0)
})

test("installing: on a phone, a signed-out visitor to the new look gets the button too", async ({
  page,
}) => {
  test.skip(!isNewLook, "the old look has it in the signed-in menu")
  await letInstall(page)
  await page.setViewportSize({ width: 390, height: 797 })
  await page.goto("/")
  await page.getByRole("button", { name: "Install app" }).click()
  await expect(page.locator("body")).toHaveAttribute("data-install-prompts", "1")
})

test("installing: on a computer, the button is at the bottom right of the home page", async ({
  page,
}) => {
  await letInstall(page)
  await signIn(page, ALICE)
  const button: Locator = page.getByRole("button", { name: "Install app" })
  await expect(button).toHaveCount(1)
  const box: { x: number; y: number } | null = await button.boundingBox()
  expect(box?.x).toBeGreaterThan(1280 * 0.75)
  expect(box?.y).toBeGreaterThan(800 * 0.85)

  await openMenu(page)
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible()
  await expect(button).toHaveCount(1)
  if (isNewLook) await page.keyboard.press("Escape")
  await button.click()
  await expect(page.locator("body")).toHaveAttribute("data-install-prompts", "1")
  await expect(button).toHaveCount(0)
})

test("installed on an iPhone: an invisible bar at the top keeps iOS from blurring it", async ({
  browser,
}) => {
  const context: BrowserContext = await browser.newContext(devices["iPhone 13"])
  const page: Page = await context.newPage()
  const bar: Locator = page.locator("#ios-top-bar")
  await page.goto("/")
  await expect(bar).toBeHidden()

  // Chromium can't be an installed iPhone app, so both conditions are made true in the page
  await page.route("/", async (route) => {
    const response: APIResponse = await route.fetch()
    let html: string = await response.text()
    for (const [condition, always] of [
      ["@supports (-webkit-touch-callout: none)", "@supports (display: block)"],
      ["@media (display-mode: standalone)", "@media all"],
    ]) {
      expect(html).toContain(condition)
      html = html.replace(condition, always)
    }
    await route.fulfill({ response, body: html })
  })
  await page.reload()
  await expect(bar).toBeVisible()

  // What iOS looks for: fixed at the top, the whole width, more than 10 px high, and a solid colour
  expect(await bar.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 11 })
  await expect(bar).toHaveCSS("position", "fixed")
  await expect(bar).toHaveCSS("background-color", "rgb(13, 13, 13)")
  // What the player must not notice: it draws nothing, and taps go through it
  await expect(bar).toHaveCSS("background-clip", "text")
  await expect(bar).toHaveCSS("pointer-events", "none")
  await context.close()
})
