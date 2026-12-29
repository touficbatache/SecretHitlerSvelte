import { readdirSync } from "fs"

import { type BrowserContext, expect, type Locator, type Page, test } from "@playwright/test"

import { addressOf } from "../../src/lib/routing"

import { NEW_GAME_CODE } from "./fake-api"
import { ALICE, db, gameInProgress, isNewLook, resetApi, signIn, sleep, until } from "./helpers"

/*
 * Opening the app in the new look (see src/lib/opening.ts): the page only shows once it is whole. A
 * new page is tested as soon as its file exists.
 */

test.skip(!isNewLook, "today's look has no loading screen")

const PAGES: string[] = readdirSync("src/routes", { recursive: true })
  .map(String)
  .filter((file) => file.endsWith("+page.svelte") && !file.startsWith("design"))
  .map((file) => addressOf(`/src/routes/${file}`))

/** The pages that need a game to show anything, and the one that makes a new one. */
const GAMES: Record<string, Record<string, unknown>> = {
  "/createGame": { status: "waiting", subStatus: null, currentSession: null },
  "/waitingRoom": { status: "waiting", subStatus: null, currentSession: null },
  "/intro": {
    status: "settingUp",
    subStatus: null,
    currentSession: null,
    settings: { hidePicsGameInfo: false, skipLongIntro: false },
    startedAt: Date.now(),
    pendingTransition: { at: Date.now() + 600_000, kind: "finishSetup" },
  },
  "/gameplay": {},
}

/** What was on the screen when the cover went away. */
interface Opening {
  /** How long the loading screen was there, in ms. */
  shownFor: number | undefined
  /** The text and the pieces of the page. */
  size: number
  /** The pictures of the page that weren't downloaded yet. */
  missing: string[]
  /** Whether a screen reader was still told that the app loads, on the next frame. */
  saysLoading?: boolean
}

const loadingScreen: (page: Page) => Locator = (page) => page.locator(".loading-screen")

/** Writes down what the page looks like at the very moment it is uncovered. */
async function watchOpening(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // The browser only remembers the first 250 files otherwise
    performance.setResourceTimingBufferSize(5000)
    let shownAt: number | undefined
    const observer: MutationObserver = new MutationObserver(() => {
      if (shownAt === undefined && document.querySelector(".loading-screen.visible") !== null) {
        shownAt = performance.now()
      }
      if (document.documentElement.classList.contains("opening")) {
        ;(window as any).wasCovered = true
        return
      }
      if (!(window as any).wasCovered) return
      observer.disconnect()
      const main: HTMLElement | null = document.querySelector("main")
      const pieces: Element[] = [...(main?.querySelectorAll("*") ?? [])]
      const urls: string[] = pieces.flatMap((piece) => {
        const styles: string[] = [undefined, "::before", "::after"].map(
          (part) => getComputedStyle(piece, part).backgroundImage,
        )
        return styles.flatMap((style) =>
          [...style.matchAll(/url\("(.+?)"\)/g)].map(([, url]) => url),
        )
      })
      const there: Set<string> = new Set(
        performance.getEntriesByType("resource").map((e) => e.name),
      )
      const missing: string[] = urls.filter((url) => !url.startsWith("data:") && !there.has(url))
      const images: HTMLImageElement[] = [...(main?.querySelectorAll("img") ?? [])]
      const opening: Opening = {
        shownFor: shownAt === undefined ? undefined : performance.now() - shownAt,
        size: (main?.innerText.trim().length ?? 0) + pieces.length,
        missing: [
          ...new Set([
            ...missing,
            ...images.filter((image) => image.naturalWidth === 0).map(({ src }) => src),
          ]),
        ],
      }
      requestAnimationFrame(() => {
        const status: string = ".loading-screen[role=status]:not([aria-hidden])"
        opening.saysLoading = document.querySelector(status) !== null
        ;(window as any).openingSeen = opening
      })
    })
    observer.observe(document, { attributes: true, childList: true, subtree: true })
  })
}

async function openingOf(page: Page): Promise<Opening> {
  let opening: Opening | undefined
  await until(
    async () => {
      opening = await page.evaluate(() => (window as any).openingSeen).catch(() => undefined)
      return opening !== undefined
    },
    `${page.url()} to open`,
    30_000,
  )
  return opening as Opening
}

/** Every screen and picture of the new look takes this long to come. */
async function slowDown(page: Page, ms: number): Promise<void> {
  await page.route(/\/src\/lib\/design\/(screens|art)\//, async (route) => {
    await sleep(ms)
    await route.continue().catch(() => undefined)
  })
}

async function expectWhole(page: Page, path: string): Promise<Opening> {
  const opening: Opening = await openingOf(page)
  const { missing, saysLoading, size, shownFor }: Opening = opening
  expect(missing, path).toEqual([])
  expect(size, path).toBeGreaterThan(3)
  expect(shownFor, path).toBeGreaterThan(0)
  expect(saysLoading, path).toBe(false)
  // It leaves nothing behind
  await expect(loadingScreen(page), path).toHaveCount(0)
  return opening
}

test("on a slow connection, every page is whole when it shows", async ({ browser }) => {
  test.setTimeout(180_000)
  expect(PAGES).toEqual(expect.arrayContaining(["/", "/logout", ...Object.keys(GAMES)]))
  await resetApi()
  const context: BrowserContext = await browser.newContext()
  const first: Page = await context.newPage()
  await signIn(first, ALICE)

  async function openPage(path: string, code?: string): Promise<void> {
    const page: Page = await context.newPage()
    await watchOpening(page)
    await slowDown(page, 100)
    if (code !== undefined) {
      await db("PUT", `ongoingGames/${code}`, gameInProgress(GAMES[path]))
    }
    await page.goto(path)
    await expectWhole(page, path)
    await page.close()
  }

  // The others don't touch what is on the device: a few at a time
  const others: string[] = PAGES.filter((path) => !(path in GAMES) && path !== "/logout")
  for (let index: number = 0; index < others.length; index += 3) {
    await Promise.all(others.slice(index, index + 3).map((path) => openPage(path)))
  }
  // It makes that game the current one, which the next pages then show
  for (const path of Object.keys(GAMES)) await openPage(path, NEW_GAME_CODE)
  await first.evaluate(() => localStorage.removeItem("gameCode"))
  await openPage("/logout")
  await context.close()
})

test("on a very slow one, the page is whole too, and doesn't wait for the others", async ({
  browser,
}) => {
  await resetApi()
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, ALICE)
  await watchOpening(page)
  await slowDown(page, 900)
  await page.goto("/")
  // All of them, six at a time, would take twice as long
  expect((await expectWhole(page, "/")).shownFor).toBeLessThan(11_000)
  await page.context().close()
})

test("the loading screen is there from the start, and leaves once its bar is full", async ({
  browser,
}) => {
  await resetApi()
  const context: BrowserContext = await browser.newContext()
  const page: Page = await context.newPage()
  await signIn(page, ALICE)
  await watchOpening(page)
  await slowDown(page, 50)
  // As on a first visit
  await page.evaluate(() => localStorage.removeItem("loaded"))
  await page.goto("/", { waitUntil: "commit" })
  // Before its own files are there
  await expect(page.locator("#first-scene .half.blue")).toBeVisible()
  await expect(loadingScreen(page)).toHaveCount(0)
  await expect(page.locator(".loading-screen.visible")).toHaveCount(1)
  // The bar is full before it goes
  await expect(loadingScreen(page)).toHaveAttribute("style", /--p: 1(;|$)/)
  await openingOf(page)
  await expect(page.locator("#first-scene")).toBeHidden()
  expect(await page.evaluate(() => localStorage.getItem("loaded"))).not.toBeNull()
  await expect(page.getByRole("button", { name: "Create game" })).toBeVisible()

  // The box with the wins only falls once it can be seen
  await expect(page.locator(".wins.falls:not(.waiting)")).toHaveCount(1)
  await context.close()
})

test("a page that has nothing to show doesn't keep the loading screen for ever", async ({
  browser,
}) => {
  await resetApi()
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, ALICE)
  await watchOpening(page)
  // A game that doesn't exist
  await db("DELETE", `ongoingGames/${NEW_GAME_CODE}`)
  await page.evaluate((code) => localStorage.setItem("gameCode", code), NEW_GAME_CODE)
  await page.goto("/gameplay")
  await openingOf(page)
  await expect(loadingScreen(page)).toHaveCount(0)
  await page.context().close()
})

test("a file that can't be downloaded doesn't hold the app", async ({ browser }) => {
  await resetApi()
  const context: BrowserContext = await browser.newContext()
  const page: Page = await context.newPage()
  await page.route(/\/art\/boards\//, (route) => route.abort())
  await signIn(page, ALICE)
  await expect(page.getByRole("button", { name: "Create game" })).toBeVisible()
  await expect(loadingScreen(page)).toHaveCount(0)
  await context.close()
})
