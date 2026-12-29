import { expect, type Locator, type Page, test } from "@playwright/test"

import {
  ACCOUNT_PAGE,
  ALICE,
  atRest,
  BOB,
  createEmailUser,
  createPhoneUser,
  db,
  enterGame,
  gameInProgress,
  hasMenuBar,
  homeNickname,
  isNewLook,
  openAccount,
  openMenu,
  openProfile,
  phoneLink,
  playfulButton,
  resetApi,
  screen,
  setGamesForSelf,
  signIn,
  type TestUser,
} from "./helpers"

/*
 * Every window opens and closes the same way, whatever takes it off the page (see Overlay.svelte).
 */

/** A window that opened or closed. */
interface Movement {
  /** How long it takes: 0 without any movement. */
  ms: number
  /** It only starts once the window is on the screen, however long that takes the browser. */
  isWaiting: boolean
  text: string
}

type Box = Awaited<ReturnType<Locator["boundingBox"]>>

interface Recording {
  opened: Movement[]
  /** Without those that go at once. With what they showed at first, and in their last frame. */
  closed: (Movement & { lastText: string })[]
  /** The pages that were on the screen, frame by frame. */
  frames: { isHome: boolean; isHistory: boolean }[]
}

let alice: Page

test.beforeAll(async ({ browser }) => {
  alice = await (await browser.newContext()).newPage()
  await signIn(alice, ALICE)
})

test.beforeEach(async () => {
  await resetApi()
})

/** Records every window that opens or closes during `act`, however slow the computer is. */
async function record(page: Page, act: () => Promise<unknown>): Promise<Recording> {
  await page.evaluate(() => {
    const recording: Recording = { opened: [], closed: [], frames: [] }
    const closing: Map<Element, Recording["closed"][number]> = new Map()
    const known: Set<Element> = new Set()
    const overlays: (node: Node) => Element[] = (node) =>
      node instanceof Element
        ? [...node.querySelectorAll(".z-max"), ...(node.matches(".z-max") ? [node] : [])]
        : []
    const observer: MutationObserver = new MutationObserver((mutations) => {
      // A window and what is around it can both be reported
      for (const overlay of mutations.flatMap((m) => [...m.addedNodes]).flatMap(overlays)) {
        const box: Element | null = overlay.lastElementChild
        if (box === null || known.has(box)) continue
        known.add(box)
        const text: string = box.textContent ?? ""
        const animation: Animation | undefined = box.getAnimations()[0]
        const ms: number = Number(animation?.effect?.getTiming().duration ?? 0)
        const isWaiting: boolean = animation?.playState === "paused"
        // What closes is an inert copy of the window: see playClosing
        if ((overlay as HTMLElement).inert) {
          const closed: Recording["closed"][number] = { ms, isWaiting, text, lastText: text }
          closing.set(box, closed)
          recording.closed.push(closed)
        } else {
          recording.opened.push({ ms, isWaiting, text })
        }
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })
    let isOver: boolean = false
    // Right after the frame is on the screen
    const look: () => void = () => {
      for (const [box, closed] of closing) {
        if (box.isConnected) closed.lastText = box.textContent ?? ""
      }
      recording.frames.push({
        isHome: document.querySelector("#nickname, .wins .nick") !== null,
        isHistory: [...document.querySelectorAll("h1, h3")].some(
          (heading) => heading.textContent?.trim() === "Game history",
        ),
      })
      if (!isOver) requestAnimationFrame(() => setTimeout(look))
    }
    look()
    ;(window as any).stopRecording = () => {
      observer.disconnect()
      isOver = true
      look()
      return recording
    }
  })
  await act()
  return page.evaluate(() => (window as any).stopRecording())
}

const MS: number = 200

const windowWith: (page: Page, text: string) => Locator = (page, text) =>
  page.locator(".z-max").filter({ hasText: text })

const RULES: string = "each player gets a secret role"

async function openRules(page: Page): Promise<void> {
  // On a computer, the new look has it in the bar at the top
  if (!hasMenuBar(page)) await openMenu(page)
  await playfulButton(page, "How to play").click()
  await windowWith(page, RULES).waitFor()
}

/** Alice, the President, in front of her three cards. */
async function openHand(code: string): Promise<void> {
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      status: "legislativeSession",
      subStatus: "legislativeSession_presidentDiscardingPolicy",
      currentSession: {
        presidentId: ALICE.uid,
        chancellorId: BOB.uid,
        hasSucceeded: true,
        presidentPolicies: "liberal,fascist,fascist",
      },
    }),
  )
  await enterGame(alice, code, "/gameplay")
  if (isNewLook) {
    await alice.getByText("You drew three policies").waitFor({ timeout: 20_000 })
    return
  }
  await expect(alice.getByText("Bottom card", { exact: true })).toHaveCSS("opacity", "1", {
    timeout: 20_000,
  })
}

test("a window opens and closes with the same movement", async () => {
  await alice.goto("/")
  const { opened, closed } = await record(alice, async () => {
    await openRules(alice)
    await windowWith(alice, RULES).getByRole("button", { name: "Close" }).click()
    await expect(windowWith(alice, RULES)).toHaveCount(0)
  })
  expect(opened).toEqual([{ ms: MS, isWaiting: true, text: expect.stringContaining(RULES) }])
  expect(closed).toEqual([
    {
      ms: MS,
      isWaiting: true,
      text: expect.stringContaining(RULES),
      lastText: expect.stringContaining(RULES),
    },
  ])
})

test("the home page's menu moves like the windows, on a computer and on a phone", async () => {
  test.skip(!isNewLook, "today's menu has the movement that the windows copy")
  const computer: { width: number; height: number } | null = alice.viewportSize()
  if (computer === null) throw new Error("no viewport")
  await alice.goto("/")
  for (const size of [computer, { width: 390, height: 797 }]) {
    await alice.setViewportSize(size)
    const name: string = hasMenuBar(alice) ? "My account" : "Menu"
    const button: Locator = alice.getByRole("button", { name, exact: true })
    const { opened, closed } = await record(alice, async () => {
      await button.click()
      await expect(alice.getByRole("group", { name })).toBeVisible()
      await alice.keyboard.press("Escape")
      await expect(windowWith(alice, "My profile")).toHaveCount(0)
    })
    const menu: Record<string, unknown> = {
      ms: MS,
      isWaiting: true,
      text: expect.stringContaining("My profile"),
    }
    expect(opened).toEqual([menu])
    expect(closed).toEqual([{ ...menu, lastText: menu.text }])
    await expect(button).toBeFocused()
  }
  await alice.setViewportSize(computer)
})

test("a line of the menu lights up under a finger, until the menu is gone", async ({ browser }) => {
  test.skip(!isNewLook, "only the new look has these lines")
  const page: Page = await (
    await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 797 } })
  ).newPage()
  await page.goto("/")
  await page.getByRole("button", { name: "Menu", exact: true }).tap()
  const line: Locator = page.getByRole("button", { name: "How to play" })
  const touch: (type: string) => Promise<void> = (type) =>
    line.dispatchEvent(type, { pointerType: "touch" })
  await expect(line).not.toHaveClass(/hovered/)
  await touch("pointerdown")
  await expect(line).toHaveClass(/hovered/)
  // The finger moves on: it was to scroll
  await touch("pointercancel")
  await expect(line).not.toHaveClass(/hovered/)

  // What closes is a copy of the menu: the line is still lit there
  await page.evaluate(() => {
    new MutationObserver((mutations) => {
      for (const node of mutations.flatMap(({ addedNodes }) => [...addedNodes])) {
        if (!(node instanceof HTMLElement) || !node.inert) continue
        ;(window as any).lit = node.querySelector(".row.hovered")?.textContent?.trim()
      }
    }).observe(document.body, { childList: true, subtree: true })
  })
  await line.tap()
  await windowWith(page, RULES).waitFor()
  expect(await page.evaluate(() => (window as any).lit)).toBe("How to play")
  await page.context().close()
})

test("a window that goes with its phase closes too, with what it showed", async () => {
  const code: string = "700190"
  let title: string = "Choose 1 policy to discard"
  if (isNewLook) {
    // The new look has the cards to discard under the boards, not in a window
    title = "carol's party membership card"
    await db(
      "PUT",
      `ongoingGames/${code}`,
      gameInProgress({
        status: "presidentialPower",
        subStatus: "presidentialPower_investigateLoyalty",
        presidentialPower: "consumed",
        currentSession: { presidentId: ALICE.uid, beingInvestigatedPlayerId: "carol" },
      }),
    )
    await enterGame(alice, code, "/gameplay")
    await windowWith(alice, title).getByText("carol is a Liberal").waitFor()
  } else await openHand(code)
  const { closed } = await record(alice, async () => {
    await db("PATCH", `ongoingGames/${code}`, {
      status: "election",
      subStatus: "election_presidentChoosingChancellor",
      currentSession: { presidentId: BOB.uid },
    })
    await expect(windowWith(alice, title)).toHaveCount(0)
  })
  expect(closed).toHaveLength(1)
  expect(closed[0].ms).toBe(MS)
  expect(closed[0].text).toContain(title)
  expect(closed[0].lastText).toBe(closed[0].text)
})

test("the enlarged board closes the same way, and gives the keyboard back", async () => {
  test.skip(!isNewLook, "only the new look enlarges the boards")
  await openHand("700192")
  const enlarge: Locator = alice.getByRole("button", { name: /^Fascist board.*Enlarge$/ })
  const large: Locator = alice.getByRole("dialog", { name: /^Fascist board/ })
  const { opened, closed } = await record(alice, async () => {
    await enlarge.click()
    await expect(large).toBeVisible()
    await alice.keyboard.press("Escape")
    await expect(large).toHaveCount(0)
  })
  expect(opened.map(({ ms }) => ms)).toEqual([MS])
  expect(closed.map(({ ms }) => ms)).toEqual([MS])
  await expect(enlarge).toBeFocused()

  // A tap anywhere closes it too
  await enlarge.click()
  await large.click({ position: { x: 5, y: 5 } })
  await expect(large).toHaveCount(0)
})

test("nothing moves for people who reduce motion", async () => {
  await alice.emulateMedia({ reducedMotion: "reduce" })
  await alice.goto("/")
  const { opened, closed } = await record(alice, async () => {
    await openRules(alice)
    await windowWith(alice, RULES).getByRole("button", { name: "Close" }).click()
    await expect(windowWith(alice, RULES)).toHaveCount(0)
  })
  expect(opened.map(({ ms }) => ms)).toEqual([0])
  expect(closed).toEqual([])
  await alice.emulateMedia({ reducedMotion: null })
})

test("a page that goes takes its window with it: two pages are never there at once", async () => {
  // Without any game, My profile doesn't lead to the history
  await setGamesForSelf([
    {
      code: "700404",
      createdAt: Date.now(),
      startedAt: Date.now(),
      playerCount: 5,
      visibility: "private",
      status: "election",
    },
  ])
  await alice.evaluate(() => localStorage.removeItem("gameCode"))
  await alice.goto("/")
  if (isNewLook) await openProfile(alice)
  else await openMenu(alice)
  await playfulButton(alice, isNewLook ? "Show game history" : "Game history").click()
  await alice.waitForURL("**/history")
  await alice.goBack()
  if (isNewLook) {
    await playfulButton(alice, "Close").click()
    await expect(screen(alice, "My profile")).toHaveCount(0)
  }
  await openRules(alice)
  const { frames } = await record(alice, async () => {
    // The browser's own button, with the window open
    await alice.evaluate(() => (window as any).history.forward())
    await alice.waitForURL("**/history")
    await alice.locator("h1, h3").filter({ hasText: "Game history" }).first().waitFor({
      state: "attached",
    })
    await expect(windowWith(alice, RULES)).toHaveCount(0)
  })
  expect(frames.at(0)).toEqual({ isHome: true, isHistory: false })
  expect(frames.at(-1)).toEqual({ isHome: false, isHistory: true })
  expect(frames.filter(({ isHome, isHistory }) => isHome && isHistory)).toEqual([])
})

test("the sign-in window closes the same way over the home page, and only once", async ({
  browser,
}) => {
  test.skip(!isNewLook, "it is a page of its own in today's look")
  const page: Page = await (await browser.newContext()).newPage()
  await page.goto("/")
  await playfulButton(page, "Create game").click()
  await phoneLink(page).waitFor()
  const { closed } = await record(page, async () => {
    await page.keyboard.press("Escape")
    await page.keyboard.press("Escape")
    await expect(phoneLink(page)).toHaveCount(0)
  })
  expect(closed).toHaveLength(1)
  expect(closed[0].ms).toBe(MS)
  // Its title doesn't change meanwhile
  expect(closed[0].text).toContain("Sign in to create a game")
  expect(closed[0].lastText).toBe(closed[0].text)
  expect(new URL(page.url()).pathname).toBe("/")
  await expect(playfulButton(page, "Create game")).toBeFocused()
  await page.context().close()
})

test("Account settings is a window over the home page, and moves like the others", async ({
  browser,
}) => {
  test.skip(!isNewLook, "it is a page of its own in today's look")
  const user: TestUser = await createEmailUser("walt", { hasPhone: true })
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user)
  await page.goto("/")
  await homeNickname(page).waitFor()
  const title: Locator = screen(page, ACCOUNT_PAGE)
  for (const leave of [
    () => page.keyboard.press("Escape"),
    () => playfulButton(page, "Close").click(),
  ]) {
    const { opened, closed, frames } = await record(page, async () => {
      await openAccount(page)
      await title.waitFor()
      await leave()
      await expect(title).toHaveCount(0)
    })
    expect(opened.at(-1)).toMatchObject({ ms: MS, isWaiting: true })
    expect(closed.at(-1)?.text).toContain(ACCOUNT_PAGE)
    expect(closed.at(-1)).toMatchObject({ ms: MS, isWaiting: true })
    // The home page is behind it all along
    expect(frames.every(({ isHome }) => isHome)).toBe(true)
    expect(new URL(page.url()).pathname).toBe("/")
  }
  // Its address opens it too, over the home page
  await page.goto("/account")
  await title.waitFor()
  await expect(homeNickname(page)).toHaveCount(1)
  await page.context().close()
})

test("the sign-in window doesn't stay over the page it leads to", async ({ browser }) => {
  // Without an email yet: they are asked for one as soon as they get there
  const user: TestUser = await createPhoneUser("wendy")
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user, "/join/700191")
  await screen(page, "Add your email").waitFor()
  await expect(page.locator(".z-max")).toHaveCount(0)
  await page.context().close()
})

test("a window glides to the middle of what a phone's keyboard leaves of the screen", async ({
  browser,
}) => {
  test.skip(!isNewLook, "today's look leaves it to the browser")
  const page: Page = await (
    await browser.newContext({ viewport: { width: 390, height: 797 } })
  ).newPage()
  await page.goto("/login")
  await atRest(page)
  const window: Locator = page.locator(".over-page > .box")
  /** Browsers for tests have no keyboard: this is all that a page knows about it. */
  async function setHeightLeft(height: number): Promise<void> {
    await page.evaluate((height) => {
      Object.defineProperty(visualViewport, "height", { configurable: true, value: height })
      visualViewport?.dispatchEvent(new Event("resize"))
    }, height)
  }
  const before: Box = await window.boundingBox()

  const field: Locator = window.locator("input").first()
  await field.focus()
  await setHeightLeft(438)
  expect(await window.evaluate((box) => box.getAnimations().length)).toBe(1)
  await atRest(page)
  const moved: Box = await window.boundingBox()
  expect(moved?.y).toBeLessThan(before?.y ?? 0)
  const shown: Box = await field.boundingBox()
  expect(shown?.y).toBeGreaterThan(0)
  expect((shown?.y ?? 0) + (shown?.height ?? 0)).toBeLessThan(438)

  await setHeightLeft(797)
  await atRest(page)
  expect(await window.boundingBox()).toEqual(before)
  await page.context().close()
})
