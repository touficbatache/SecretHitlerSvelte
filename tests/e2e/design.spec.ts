import { type BrowserContext, expect, type Locator, type Page, test } from "@playwright/test"

import { ALICE, signIn } from "./helpers"

/*
 * The beta of the new look, which the menu turns on and off (see src/lib/new_look.ts). The other
 * tests run in one look or the other: this one goes from one to the other itself.
 */

/** Every screen of the new look is inside this. */
const newLook: (page: Page) => Locator = (page) => page.locator(".new-look")
const createGame: (page: Page) => Locator = (page) =>
  page.getByRole("button", { name: "Create game" })

for (const [device, viewport] of Object.entries({
  phone: { width: 390, height: 797 },
  computer: { width: 1280, height: 800 },
})) {
  test(`the menu turns the new look on and off, on a ${device}`, async ({ browser }) => {
    // As anybody opens the app: nothing in the browser's storage
    const context: BrowserContext = await browser.newContext({ storageState: undefined, viewport })
    const page: Page = await context.newPage()
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    const menu: Locator = page.getByRole("button", { name: "Menu" })
    await signIn(page, ALICE)
    await createGame(page).waitFor()
    await expect(newLook(page)).toHaveCount(0)

    await menu.click()
    await page.getByRole("button", { name: "New design (beta)" }).click()
    await expect(newLook(page)).not.toHaveCount(0)
    await createGame(page).waitFor()
    // It lasts, and an address can't change it any more
    await page.goto("/?design=old")
    await createGame(page).waitFor()
    await expect(newLook(page)).not.toHaveCount(0)

    if (device === "phone") {
      // Its menu is a window, which Escape closes
      await menu.click()
      await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible()
      await page.keyboard.press("Escape")
      await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0)
      await expect(menu).toBeFocused()
      await menu.click()
    }
    const beta: Locator = page.getByRole("switch", { name: "New design (beta)" })
    await expect(beta).toBeChecked()
    await beta.click()
    await expect(newLook(page)).toHaveCount(0)
    await createGame(page).waitFor()
    await page.goto("/?design=new")
    await createGame(page).waitFor()
    await expect(newLook(page)).toHaveCount(0)
    expect(errors).toEqual([])
    await context.close()
  })
}
