import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test"

import { ALICE, signIn } from "./helpers"

/*
 * Installing the app. These run in Chromium, which only pretends to be an iPhone here: whether
 * the steps match the real Share menu has to be checked on a phone.
 */

const hint: (page: Page) => Locator = (page) => page.getByText("Add to Home Screen")

test("installing: an iPhone gets a hint, until it is dismissed", async ({ browser }) => {
  const context: BrowserContext = await browser.newContext(devices["iPhone 13"])
  const page: Page = await context.newPage()

  // Not for someone on their way to a game: the installed app would open without it
  await page.goto("/login?next=/join/012345")
  await expect(page.getByRole("button", { name: "Use my phone number" })).toBeVisible({
    timeout: 60_000,
  })
  await expect(hint(page)).toHaveCount(0)

  await page.goto("/login")
  await expect(hint(page)).toBeVisible()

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

test("installing: the menu has a button when the browser can do it", async ({ page }) => {
  // The browser's event, sent before the app has started: it mustn't be missed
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
  await signIn(page, ALICE)
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible()
  await expect(hint(page)).toHaveCount(0)

  await page.getByRole("button", { name: "Menu" }).click()
  await page.getByRole("button", { name: "Install app" }).click()
  await expect(page.locator("body")).toHaveAttribute("data-install-prompts", "1")

  // The browser's window opens only once per event, so the button is gone
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0)
  await page.getByRole("button", { name: "Menu" }).click()
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0)
})
