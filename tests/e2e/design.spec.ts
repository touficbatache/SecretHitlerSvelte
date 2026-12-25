import { expect, type Locator, type Page, test } from "@playwright/test"

import { ALICE, signIn } from "./helpers"

/*
 * Which look the app opens in (see src/lib/new_look.ts). The other tests run in both: this one goes
 * from one look to the other itself.
 */

/** Every screen of the new look is inside this. */
const newLook: (page: Page) => Locator = (page) => page.locator(".new-look")
const createGame: (page: Page) => Locator = (page) =>
  page.getByRole("button", { name: "Create game" })

test("the new look is only for a browser that asked for it, and lasts until it asks for today's", async ({
  browser,
}) => {
  // As anybody opens the app: nothing in the browser's storage
  const page: Page = await (await browser.newContext({ storageState: undefined })).newPage()
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await signIn(page, ALICE)
  await createGame(page).waitFor()
  await expect(newLook(page)).toHaveCount(0)

  await page.goto("/?design=new")
  await createGame(page).waitFor()
  await expect(newLook(page)).not.toHaveCount(0)
  await page.goto("/")
  await createGame(page).waitFor()
  await expect(newLook(page)).not.toHaveCount(0)

  // On phones, its menu is a window, which Escape closes
  await page.setViewportSize({ width: 390, height: 797 })
  await page.getByRole("button", { name: "Menu" }).click()
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused()

  await page.goto("/?design=old")
  await createGame(page).waitFor()
  await expect(newLook(page)).toHaveCount(0)
  await page.goto("/")
  await createGame(page).waitFor()
  await expect(newLook(page)).toHaveCount(0)
  expect(errors).toEqual([])
  await page.context().close()
})
