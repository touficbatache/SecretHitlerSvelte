import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  ALICE,
  atRest,
  db,
  enterGame,
  gameInProgress,
  isNewLook,
  resetApi,
  signIn,
  sleep,
  until,
} from "./helpers"

/* From one page to another (see src/lib/page_transition.ts) */

/** Something that starts to fade: the whole page, or what comes after it. */
interface Fade {
  kind: "out" | "in" | "late"
  path: string
  text: string
  /** Since the last tap, in ms. */
  after: number
}

async function playerPage(browser: Browser, isSignedIn: boolean = true): Promise<Page> {
  const page: Page = await (await browser.newContext()).newPage()
  await page.addInitScript(() => {
    const fades: Fade[] = ((window as any).fades = [])
    let tappedAt: number = 0
    addEventListener("click", () => (tappedAt = performance.now()), { capture: true })
    const animate: Element["animate"] = Element.prototype.animate
    Element.prototype.animate = function (...args) {
      const frames: Keyframe[] = Array.isArray(args[0]) ? args[0] : []
      const isPage: boolean = this === document.querySelector("main")
      if (isPage || frames.length === 2) {
        fades.push({
          kind: !isPage ? "late" : frames[1].opacity === 0 ? "out" : "in",
          path: location.pathname,
          text: (this as HTMLElement).innerText,
          after: performance.now() - tappedAt,
        })
      }
      return animate.apply(this, args)
    }
  })
  if (isSignedIn) await signIn(page, ALICE)
  return page
}

const fadesOf: (page: Page) => Promise<Fade[]> = (page) =>
  page.evaluate(() => (window as any).fades)

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path)
  await atRest(page)
  await page.evaluate(() => ((window as any).fades.length = 0))
}

const joinGame: (page: Page) => Promise<void> = (page) =>
  page.getByRole("button", { name: "Join game" }).click()

test.beforeEach(resetApi)

test("a page goes at the tap, and the next one shows whole", async ({ browser }) => {
  const page: Page = await playerPage(browser)
  // Its list takes a while, but not too long to wait for
  await page.route("**/getActivePublicGames", async (route) => {
    await sleep(250)
    await route.continue()
  })
  await open(page, "/")
  await joinGame(page)
  await page.waitForURL("**/joinGame")
  await expect(page.getByRole("button", { name: "Back" }).first()).toBeVisible()
  if (!isNewLook) {
    expect(await fadesOf(page)).toEqual([])
    await page.context().close()
    return
  }
  await until(async () => (await fadesOf(page)).length === 2, "the join page")
  const [out, next]: Fade[] = await fadesOf(page)
  expect(out).toMatchObject({ kind: "out", path: "/" })
  expect(out.after).toBeLessThan(100)
  expect(next).toMatchObject({ kind: "in", path: "/joinGame" })
  expect(next.text).toMatch(/No one's playing right now/)

  await page.goBack()
  await until(async () => (await fadesOf(page)).length === 4, "the way back")
  expect((await fadesOf(page))[3]).toMatchObject({
    kind: "in",
    path: "/",
    text: expect.stringMatching(/Create game/),
  })

  // Nothing is left of it
  await atRest(page)
  await expect(page.locator("html.changing")).toHaveCount(0)
  await page.context().close()
})

test("the home page stays behind its windows", async ({ browser }) => {
  test.skip(!isNewLook, "they are pages in the old look")
  const page: Page = await playerPage(browser)
  await open(page, "/")
  await page
    .getByRole("button", { name: /Open your profile/ })
    .first()
    .click()
  await page.waitForURL("**/profile")
  await atRest(page)
  const isPage: (fade: Fade) => boolean = ({ kind }) => kind !== "late"
  expect((await fadesOf(page)).filter(isPage)).toEqual([])
  await page.context().close()

  const visitor: Page = await playerPage(browser, false)
  await open(visitor, "/")
  await joinGame(visitor)
  await visitor.waitForURL("**/login?next=/joinGame")
  await atRest(visitor)
  expect((await fadesOf(visitor)).filter(isPage)).toEqual([])
  await visitor.context().close()
})

test("on a phone, My profile and Account settings are pages like the others", async ({
  browser,
}) => {
  test.skip(!isNewLook, "they are always pages in the old look")
  const page: Page = await playerPage(browser)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, "/")
  /** What went and what came since the last time. */
  async function next(): Promise<Fade[]> {
    await until(async () => (await fadesOf(page)).length >= 2, "the next page")
    await atRest(page)
    const fades: Fade[] = await fadesOf(page)
    await page.evaluate(() => ((window as any).fades.length = 0))
    expect(fades.map(({ kind }) => kind)).toEqual(["out", "in"])
    expect(fades[0].after).toBeLessThan(100)
    return fades
  }

  for (const [line, path, title] of [
    ["My profile", "/profile", /My profile/i],
    ["Account settings", "/account", /Account settings/i],
  ] as const) {
    await page.getByRole("button", { name: "Menu" }).click()
    await page.getByRole("button", { name: line }).click()
    expect((await next())[1]).toMatchObject({ path, text: expect.stringMatching(title) })
    await page.getByRole("button", { name: "Back" }).click()
    const [gone, home]: Fade[] = await next()
    expect(gone.text).toMatch(title)
    expect(home).toMatchObject({ path: "/", text: expect.stringMatching(/Create game/i) })
  }
  await page.context().close()
})

test("what takes too long fades in after its page, and a refresh keeps what was there", async ({
  browser,
}) => {
  test.skip(!isNewLook, "the old look shows a spinner")
  const page: Page = await playerPage(browser)
  await page.route("**/getActivePublicGames", async (route) => {
    await sleep(1500)
    await route.continue()
  })
  await open(page, "/")
  await joinGame(page)
  await expect(page.getByRole("status", { name: "Loading the public games" })).toHaveCount(2)
  await until(async () => (await fadesOf(page)).length === 3, "the public games")
  const [out, next, late]: Fade[] = await fadesOf(page)
  expect(out.after).toBeLessThan(100)
  expect(next.kind).toBe("in")
  expect(next.text).not.toMatch(/No one's playing/)
  expect(late).toMatchObject({
    kind: "late",
    text: expect.stringMatching(/No one's playing right now/),
  })

  const refresh: Locator = page.getByRole("button", { name: "Refresh" })
  await refresh.click()
  await expect(refresh).toHaveAttribute("aria-busy", "true")
  await expect(page.getByText("No one's playing right now")).toBeVisible()
  await expect(refresh).toHaveAttribute("aria-busy", "false")
  await page.context().close()
})

test("a game goes from its lobby to its end without an empty page in between", async ({
  browser,
}) => {
  test.skip(!isNewLook, "the old look changes pages at once")
  const code: string = "700401"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({ status: "waiting", subStatus: null, currentSession: null, startedAt: null }),
  )
  const page: Page = await playerPage(browser)
  await enterGame(page, code, "/")
  await open(page, "/")
  /** The page that went, then the one that came. */
  async function next(count: number): Promise<Fade[]> {
    await until(async () => (await fadesOf(page)).length >= 2 * count, `page ${count}`)
    return (await fadesOf(page)).slice(2 * count - 2, 2 * count)
  }

  // With a game, Create game goes through /createGame and /reconnect, which are never seen
  await page
    .getByRole("button", { name: /Create game|Reconnect|Rejoin/ })
    .first()
    .click()
  const [, lobby]: Fade[] = await next(1)
  expect(lobby).toMatchObject({ kind: "in", path: "/waitingRoom" })
  expect(lobby.text).toMatch(/Game code/i)

  await db("PATCH", `ongoingGames/${code}`, {
    status: "settingUp",
    settings: { hidePicsGameInfo: false, skipLongIntro: false },
    startedAt: Date.now(),
    pendingTransition: { at: Date.now() + 600_000, kind: "finishSetup" },
  })
  const [lobbyGone, intro]: Fade[] = await next(2)
  expect(lobbyGone.text).toMatch(/Game code/i)
  expect(intro).toMatchObject({ kind: "in", path: "/intro" })
  expect(intro.text).toMatch(/You are/i)

  await db("PUT", `ongoingGames/${code}`, gameInProgress({}))
  const [introGone, game]: Fade[] = await next(3)
  expect(introGone.text).toMatch(/You are/i)
  expect(game).toMatchObject({ kind: "in", path: "/gameplay" })
  expect(game.text).toMatch(/liberal/i)

  await page.getByRole("button", { name: /leave/i }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: /leave/i }).click()
  const [gameGone, home]: Fade[] = await next(4)
  expect(gameGone.text).toMatch(/liberal/i)
  expect(home).toMatchObject({ kind: "in", path: "/" })
  expect(home.text).toMatch(/Create game/)
  await page.context().close()
})

test("nothing fades for people who reduce motion", async ({ browser }) => {
  const page: Page = await playerPage(browser)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await open(page, "/")
  await joinGame(page)
  await page.waitForURL("**/joinGame")
  await expect(page.getByRole("button", { name: "Back" }).first()).toBeVisible()
  expect(await fadesOf(page)).toEqual([])
  await page.context().close()
})
