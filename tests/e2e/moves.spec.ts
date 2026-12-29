import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  ALICE,
  BOB,
  db,
  enterGame,
  gameInProgress,
  isNewLook,
  playfulButton,
  resetApi,
  signIn,
  type TestUser,
} from "./helpers"

/** The start of a game, and the cards that go from a hand to a pile or to a board. */

test.describe.configure({ mode: "serial" })

const PHONE: { width: number; height: number } = { width: 390, height: 844 }
const LOW_PHONE: { width: number; height: number } = { width: 320, height: 568 }
const COMPUTER: { width: number; height: number } = { width: 1280, height: 720 }

let alice: Page
let bob: Page

/** A card that left a hand: which one it was, and all that its copy showed on its way. */
interface Flight {
  index: number
  html: string
  phase: string | undefined
}

async function playerPage(browser: Browser, user: TestUser): Promise<Page> {
  const page: Page = await (await browser.newContext()).newPage()
  // Every copy of a card that flies over the table
  await page.addInitScript(() => {
    const flights: unknown[] = ((window as any).flights = [])
    const animate: typeof Element.prototype.animate = Element.prototype.animate
    Element.prototype.animate = function (...options) {
      if (this.classList.contains("flying")) {
        const { left }: DOMRect = this.getBoundingClientRect()
        const cards: Element[] = [...document.querySelectorAll("ol.hand > li .turning")]
        flights.push({
          index: cards.findIndex((card) => Math.abs(card.getBoundingClientRect().left - left) < 9),
          html: this.innerHTML,
          phase: document.querySelector("[data-phase]")?.getAttribute("data-phase"),
        })
      }
      return animate.apply(this, options)
    }
  })
  await signIn(page, user)
  return page
}

test.beforeAll(async ({ browser }) => {
  alice = await playerPage(browser, ALICE)
  bob = await playerPage(browser, BOB)
})

test.beforeEach(async () => {
  await resetApi()
})

const flightsOf: (page: Page) => Promise<Flight[]> = (page) =>
  page.evaluate(() => (window as any).flights)
const forgetFlights: (page: Page) => Promise<void> = (page) =>
  page.evaluate(() => {
    ;(window as any).flights.length = 0
  })
const flying: (page: Page) => Locator = (page) => page.locator(".flying")
const phase: (page: Page, name: string) => Locator = (page, name) =>
  page.locator(`[data-phase="${name}"]`)
/** The faces of the cards. Only those who hold them may have them on their page. */
const FACES: RegExp = /policy-(liberal|fascist)|(Liberal|Fascist) policy/

const PRESIDENT: string = "legislativeSession_presidentDiscardingPolicy"
const CHANCELLOR: string = "legislativeSession_chancellorDiscardingPolicy"
const ENACTED: string = "legislativeSession_sessionEndedWithPolicyEnactment"

const policies: (fascist: number) => Record<string, unknown> = (fascist) => ({
  drawPile: "liberal,liberal,fascist",
  board: { liberal: 1, fascist },
})

/** The long intro, so many seconds after its start. */
async function introAt(code: string, seconds: number, lengthSeconds: number = 37): Promise<void> {
  const startedAt: number = Date.now() - seconds * 1000
  await db("PATCH", `ongoingGames/${code}`, {
    startedAt,
    pendingTransition: { at: startedAt + lengthSeconds * 1000, kind: "finishSetup" },
  })
}

const settingUp: (skipLongIntro: boolean) => Record<string, unknown> = (skipLongIntro) =>
  gameInProgress({
    status: "settingUp",
    subStatus: null,
    currentSession: null,
    settings: { hidePicsGameInfo: false, skipLongIntro },
  })

test("the long intro has five pages, then a large count, on a phone and on a computer", async () => {
  const code: string = "700901"
  await db("PUT", `ongoingGames/${code}`, settingUp(false))
  await introAt(code, 0)
  await enterGame(alice, code, "/intro")

  if (!isNewLook) {
    // The old look has its own pages, in the same time
    for (const [seconds, text] of [
      [1, "Your secret role"],
      [10, "To win, enact 5 liberal policies"],
      [22, "You lose if 6 fascist policies are enacted"],
    ] as const) {
      await introAt(code, seconds)
      await expect(alice.getByText(text).first()).toBeVisible()
    }
    await introAt(code, 34.5)
    await expect(alice.getByRole("timer")).toHaveText(/[123]/)
    return
  }

  for (const size of [PHONE, LOW_PHONE, COMPUTER]) {
    await alice.setViewportSize(size)
    for (const [index, [seconds, title]] of (
      [
        [1, "You are a Liberal"],
        [6, "How you win"],
        [13, "How you lose"],
        [20, "Each round, a vote"],
        [27, "Then, a policy"],
      ] as const
    ).entries()) {
      await introAt(code, seconds)
      await expect(alice.getByRole("heading", { name: title })).toBeVisible()
      await expect(alice.getByRole("img", { name: `Page ${index + 1} of 5` })).toBeVisible()
      await expect(alice.getByText("Don't show your screen to anyone")).toHaveCount(
        index === 0 ? 1 : 0,
      )
      // Nothing is cut: what is in the middle stays between the title and the strip
      const edges: number[] = await alice.evaluate(() => {
        const boxOf: (selector: string) => DOMRect = (selector) =>
          (document.querySelector(selector) as Element).getBoundingClientRect()
        const middle: DOMRect[] = [
          ...document.querySelectorAll(".middle .drawing, .middle .cards > *"),
        ].map((piece) => piece.getBoundingClientRect())
        return [
          boxOf(".head").bottom,
          Math.min(...middle.map((box) => box.top)),
          Math.max(...middle.map((box) => box.bottom)),
          boxOf("footer").top,
          boxOf("footer").bottom,
          innerHeight,
        ]
      })
      const [head, top, bottom, strip, end, height]: number[] = edges
      expect(top).toBeGreaterThanOrEqual(head - 1)
      expect(bottom).toBeLessThanOrEqual(strip + 1)
      expect(end).toBeLessThanOrEqual(height + 1)
    }
    await introAt(code, 34.5)
    const number: Locator = alice.locator(".intro-number").last()
    await expect(number).toHaveText(/[123]/)
    await expect(alice.getByRole("heading")).toHaveCount(0)
  }
})

test("the short intro only has the role, then the count", async () => {
  const code: string = "700902"
  await alice.setViewportSize(PHONE)
  await db("PUT", `ongoingGames/${code}`, settingUp(true))
  await introAt(code, 0, 60)
  await enterGame(alice, code, "/intro")
  if (isNewLook) {
    await expect(alice.getByRole("heading", { name: "You are a Liberal" })).toBeVisible()
    await expect(alice.getByText("Don't show your screen to anyone")).toBeVisible()
    await expect(alice.getByRole("img", { name: /^Page/ })).toHaveCount(0)
  } else {
    await expect(alice.getByText("Your secret role").first()).toBeVisible()
  }
  await introAt(code, 5.5, 8)
  await expect(alice.getByRole("timer").last()).toHaveText(/[123]/)
})

test("a discard reaches the pile before the screen changes, and the others only see a back", async () => {
  test.skip(!isNewLook, "the old look has no pile")
  const code: string = "700903"
  await alice.setViewportSize(PHONE)
  await bob.setViewportSize(COMPUTER)
  const session: Record<string, unknown> = {
    presidentId: ALICE.uid,
    chancellorId: "dave",
    hasSucceeded: true,
  }
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      status: "legislativeSession",
      subStatus: PRESIDENT,
      currentSession: { ...session, presidentPolicies: "liberal,fascist,fascist" },
      policies: policies(2),
    }),
  )
  await Promise.all([alice, bob].map((page) => enterGame(page, code, "/gameplay")))
  await expect(bob.locator("ol.hand > li")).toHaveCount(3)
  // Its place in the hand is read where it lies: only once the cards have been dealt
  await alice.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll("ol.hand .turning")]
        .flatMap((card) => card.getAnimations())
        .map(({ finished }) => finished),
    ),
  )
  const chosen: Locator = alice.getByRole("button", { name: /^Discard the middle card/ })
  await chosen.click()
  await expect(chosen).toHaveAttribute("aria-pressed", "true")
  await Promise.all([alice, bob].map(forgetFlights))
  await playfulButton(alice, "Discard").click()
  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: CHANCELLOR,
    currentSession: { ...session, chancellorPolicies: "liberal,fascist" },
  })
  for (const page of [alice, bob]) {
    await expect(phase(page, CHANCELLOR)).toHaveCount(1)
    await expect(flying(page)).toHaveCount(0)
  }

  // The President sees their own card leave, once
  const own: Flight[] = await flightsOf(alice)
  expect(own.map((flight) => [flight.index, flight.phase])).toEqual([[1, PRESIDENT]])
  // The others see one leave while the President still has the cards, and nothing says which it is
  const seen: Flight[] = await flightsOf(bob)
  expect(seen).toHaveLength(1)
  expect(seen[0].phase).toBe(PRESIDENT)
  expect(seen[0].html).not.toMatch(FACES)
  expect(await bob.locator("main.table").innerHTML()).not.toMatch(FACES)

  // The Chancellor's two cards: one goes to the pile, then the other to the board
  await expect(bob.locator("ol.hand > li")).toHaveCount(2)
  await Promise.all([alice, bob].map(forgetFlights))
  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: ENACTED,
    pendingTransition: { at: Date.now() + 30_000, kind: "nextElection" },
    currentSession: { ...session, enactedPolicy: "fascist" },
    policies: policies(3),
  })
  for (const page of [alice, bob]) {
    await expect(phase(page, ENACTED)).toHaveCount(1)
    await expect(flying(page)).toHaveCount(0)
    const [discarded, enacted, ...others]: Flight[] = await flightsOf(page)
    expect(others).toEqual([])
    expect([discarded.phase, enacted.phase]).toEqual([CHANCELLOR, CHANCELLOR])
    expect(discarded.html).not.toMatch(FACES)
    expect(enacted.html).toContain("policy-fascist")
    expect(new Set([discarded.index, enacted.index])).toEqual(new Set([0, 1]))
    // It lies there: it doesn't drop too
    const last: Locator = page.locator('[data-board="fascist"] > i').last()
    await expect(page.locator('[data-board="fascist"] > i')).toHaveCount(3)
    await expect(last).toHaveCSS("animation-name", "none")
  }
})

test("a veto that is accepted sends both cards to the pile", async () => {
  test.skip(!isNewLook, "the old look has no pile")
  const code: string = "700904"
  const session: Record<string, unknown> = {
    presidentId: "carol",
    chancellorId: "dave",
    hasSucceeded: true,
  }
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      status: "legislativeSession",
      subStatus: "legislativeSession_chancellorSeekingVeto",
      currentSession: { ...session, chancellorPolicies: "liberal,fascist" },
      policies: policies(5),
    }),
  )
  await enterGame(bob, code, "/gameplay")
  await expect(bob.locator("ol.hand > li")).toHaveCount(2)
  await forgetFlights(bob)
  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "legislativeSession_sessionEndedWithVeto",
    pendingTransition: { at: Date.now() + 30_000, kind: "nextElection" },
    currentSession: session,
  })
  await expect(phase(bob, "legislativeSession_sessionEndedWithVeto")).toHaveCount(1)
  await expect(flying(bob)).toHaveCount(0)
  const flights: Flight[] = await flightsOf(bob)
  expect(flights.map((flight) => flight.index).sort()).toEqual([0, 1])
  expect(flights.map((flight) => flight.html).join()).not.toMatch(FACES)
})

test("the policies that the President peeks at come from the pile, and go back to it", async () => {
  test.skip(!isNewLook, "the old look has no pile")
  const code: string = "700905"
  await alice.evaluate(() => sessionStorage.clear())
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      status: "presidentialPower",
      subStatus: "presidentialPower_policyPeek",
      currentSession: { presidentId: ALICE.uid, chancellorId: "dave" },
      policies: policies(3),
    }),
  )
  await alice.setViewportSize(PHONE)
  await bob.setViewportSize(PHONE)
  await Promise.all([alice, bob].map((page) => enterGame(page, code, "/gameplay")))
  for (const page of [alice, bob]) {
    await expect(page.locator("ol.hand > li")).toHaveCount(3)
    await expect(page.locator('[data-pile="Draw"]')).toBeVisible()
  }
  await db("PATCH", `ongoingGames/${code}`, {
    presidentialPower: "done",
    pendingTransition: { at: Date.now() + 30_000, kind: "nextElection" },
  })
  for (const page of [alice, bob]) {
    // Their places stay, so that nothing jumps
    await expect(page.locator("ol.hand > li.flown")).toHaveCount(3)
    await expect(page.locator("ol.hand > li").first()).toBeHidden()
  }
  // Those who come back once it is done don't see them again
  await bob.reload()
  await expect(phase(bob, "presidentialPower_policyPeek")).toHaveCount(1)
  await expect(bob.locator("ol.hand > li.flown")).toHaveCount(3)
})

test("the cards come from the draw pile, also when the page has only just opened", async ({
  browser,
}) => {
  test.skip(!isNewLook, "nothing is dealt in the old look")
  for (const viewport of [PHONE, COMPUTER]) {
    const page: Page = await (await browser.newContext({ viewport })).newPage()
    await page.addInitScript(() => {
      const starts: number[][] = ((window as any).starts = [])
      const animate: typeof Element.prototype.animate = Element.prototype.animate
      Element.prototype.animate = function (...options) {
        const animation: Animation = animate.apply(this, options)
        if (this.classList.contains("turning")) {
          // Its first moment, before it leaves the pile
          const { left, top, width, height }: DOMRect = this.getBoundingClientRect()
          starts.push([left + width / 2, top + height / 2])
        }
        return animation
      }
    })
    await page.goto(`/design/gameplay?phase=presidentialPower_policyPeek`)
    await expect.poll(() => page.evaluate(() => (window as any).starts.length)).toBe(3)
    const pile: Awaited<ReturnType<Locator["boundingBox"]>> = await page
      .locator('[data-pile="Draw"]')
      .boundingBox()
    if (pile === null) throw new Error("No draw pile")
    for (const [x, y] of await page.evaluate(() => (window as any).starts as number[][])) {
      expect(Math.abs(x - pile.x - pile.width / 2)).toBeLessThan(3)
      expect(Math.abs(y - pile.y - pile.height / 2)).toBeLessThan(3)
    }
    await page.context().close()
  }
})

test("the token moves once a failed vote was read, and the third failure enacts the top policy", async () => {
  test.skip(!isNewLook, "Nothing moves in the old look")
  const code: string = "700915"
  const rejected: (fails: number) => Record<string, unknown> = (fails) => ({
    subStatus: "election_votingEnded",
    electionTracker: fails,
    pendingTransition: { at: Date.now() + 60_000, kind: "nextElection" },
    currentSession: { presidentId: "carol", chancellorId: "dave", hasSucceeded: false },
  })
  const nomination: Record<string, unknown> = {
    subStatus: "election_presidentChoosingChancellor",
    pendingTransition: null,
    currentSession: { presidentId: ALICE.uid },
  }
  await db("PUT", `ongoingGames/${code}`, gameInProgress({ ...rejected(1), policies: policies(1) }))
  await alice.setViewportSize(PHONE)
  await bob.setViewportSize(COMPUTER)
  const pages: Page[] = [alice, bob]
  await Promise.all(pages.map((page) => enterGame(page, code, "/gameplay")))
  const token: (page: Page, fails: number) => Locator = (page, fails) =>
    page.locator(`.tracker[data-fails="${fails}"]`)
  const coin: (page: Page, looks: string) => Locator = (page, looks) =>
    page.locator(`.coin-warning${looks}`)

  // The result first: the token waits
  for (const page of pages) {
    await expect(page.getByText("The Government has failed")).toBeVisible()
    await expect(token(page, 0)).toBeVisible()
    await expect(coin(page, ".on")).toHaveCount(0)
  }
  await db("PATCH", `ongoingGames/${code}`, nomination)
  for (const page of pages) {
    await expect(token(page, 1)).toBeVisible()
    await expect(coin(page, ".on:not(.red)")).toHaveCount(1)
    await expect(phase(page, "election_presidentChoosingChancellor")).toHaveCount(1)
    await expect(page.locator("main.dark")).toHaveCount(0)
  }

  await db("PATCH", `ongoingGames/${code}`, rejected(3))
  for (const page of pages) {
    await expect(token(page, 2)).toBeVisible()
    await expect(coin(page, ".red")).toHaveCount(1)
    await forgetFlights(page)
  }
  await db("PATCH", `ongoingGames/${code}`, {
    ...nomination,
    electionTracker: 0,
    policies: policies(2),
  })
  for (const page of pages) {
    await expect(phase(page, "election_presidentChoosingChancellor")).toHaveCount(1)
    await expect(token(page, 0)).toBeVisible()
    await expect(coin(page, ".on")).toHaveCount(0)
    await expect(page.locator('[data-board="fascist"] > i')).toHaveCount(2)
    // The card was seen going to its board: nothing has to say it as well
    expect((await flightsOf(page)).length).toBe(1)
    await expect(flying(page)).toHaveCount(0)
    await expect(page.locator(".message")).toHaveCount(0)
  }
})
