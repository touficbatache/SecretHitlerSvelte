import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test"

import { ALICE, isNewLook, openMenu, phoneLink, signIn } from "./helpers"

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
  await expect(phoneLink(page)).toBeVisible({ timeout: 60_000 })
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
  // The new look's menu is a window over the page, with its own button
  await page.getByRole("button", { name: isNewLook ? "Close" : "Menu" }).click()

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

test("installing: on a phone, the menu has a button when the browser can do it", async ({
  page,
}) => {
  await letInstall(page)
  await page.setViewportSize({ width: 390, height: 797 })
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
  await button.click()
  await expect(page.locator("body")).toHaveAttribute("data-install-prompts", "1")
  await expect(button).toHaveCount(0)
})
