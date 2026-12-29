import { type BrowserContext, expect, type Locator, type Page, test } from "@playwright/test"

import { ALICE, isNewLook, signIn } from "./helpers"

/* Everybody has the new look, whatever their browser remembers (see src/lib/new_look.ts). */

const createGame: (page: Page) => Locator = (page) =>
  page.getByRole("button", { name: "Create game" })

for (const [device, viewport] of Object.entries({
  phone: { width: 390, height: 797 },
  computer: { width: 1280, height: 800 },
})) {
  for (const [who, design] of Object.entries({
    "who opens the app for the first time": undefined,
    "who had turned the beta on": "new",
  })) {
    test(`${who} has the new look, on a ${device}`, async ({ baseURL, browser }) => {
      test.skip(!isNewLook, "It is the same test in both looks")
      const localStorage: { name: string; value: string }[] =
        design === undefined ? [] : [{ name: "design", value: design }]
      const context: BrowserContext = await browser.newContext({
        storageState: { cookies: [], origins: [{ origin: baseURL ?? "", localStorage }] },
        viewport,
      })
      const page: Page = await context.newPage()
      const errors: string[] = []
      page.on("pageerror", (error) => errors.push(error.message))
      // Signed out, then signed in
      await page.goto("/")
      await createGame(page).waitFor()
      await expect(page.locator(".new-look")).not.toHaveCount(0)
      await signIn(page, ALICE)
      await createGame(page).waitFor()
      await expect(page.locator(".new-look")).not.toHaveCount(0)

      if (device === "phone") {
        // Escape closes its menu
        const menu: Locator = page.getByRole("button", { name: "Menu" })
        await menu.click()
        await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible()
        await expect(page.getByText("New design")).toHaveCount(0)
        await page.keyboard.press("Escape")
        await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0)
        await expect(menu).toBeFocused()
      }
      await expect(page.getByText("New design")).toHaveCount(0)
      expect(errors).toEqual([])
      await context.close()
    })
  }
}
