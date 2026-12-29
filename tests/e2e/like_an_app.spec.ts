import { type BrowserContext, type CDPSession, expect, type Page, test } from "@playwright/test"

import { atRest } from "./helpers"

/* The page doesn't zoom, and its pictures can't be saved with a long press (see src/lib/like_an_app.ts) */

const scaleOf: (page: Page) => Promise<number | undefined> = (page) =>
  page.evaluate(() => window.visualViewport?.scale)

test("two fingers don't zoom the page", async ({ browser }) => {
  const context: BrowserContext = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 797 },
  })
  const page: Page = await context.newPage()
  await page.goto("/")
  await atRest(page)
  const cdp: CDPSession = await context.newCDPSession(page)
  await cdp.send("Input.synthesizePinchGesture", {
    x: 195,
    y: 300,
    scaleFactor: 2,
    gestureSourceType: "touch",
  })
  expect(await scaleOf(page)).toBe(1)
  await context.close()
})

test("a picture has no menu to save it, and the rest of the page keeps its own", async ({
  page,
}) => {
  await page.goto("/")
  await atRest(page)
  await expect(page.getByRole("button", { name: "Join game" })).toBeVisible()
  // Both looks have some, but not on the same pages
  await page.evaluate(() => document.querySelector("main")?.append(new Image()))
  const isMenuStopped: (selector: string) => Promise<boolean> = (selector) =>
    page
      .locator(selector)
      .first()
      .evaluate(
        (element) =>
          !element.dispatchEvent(
            new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
          ),
      )
  expect(await isMenuStopped("main img")).toBe(true)
  expect(await isMenuStopped("main button")).toBe(false)
})
