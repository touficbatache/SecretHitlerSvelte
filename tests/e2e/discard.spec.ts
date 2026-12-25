import {
  type Browser,
  type BrowserContext,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test"

import {
  actionCalls,
  ALICE,
  BOB,
  db,
  enterGame,
  failApi,
  gameInProgress,
  isNewLook,
  resetApi,
  signIn,
  sleep,
  type TestUser,
  until,
} from "./helpers"

test.describe.configure({ mode: "serial" })

let alice: Page
let bob: Page

async function playerPage(browser: Browser, user: TestUser): Promise<Page> {
  const page: Page = await (await browser.newContext()).newPage()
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

const cards: (page: Page) => Locator = (page) => page.getByRole("button", { name: /^Discard the / })
const card: (page: Page, name: string) => Locator = (page, name) =>
  page.getByRole("button", { name: `Discard the ${name}`, exact: true })
// A button's label is drawn twice, so its name reads "Yes Yes"
const button: (page: Page, label: string) => Locator = (page, label) =>
  page.getByRole("button", { name: new RegExp(`^${label}( ${label})?$`) })
const question: (page: Page) => Locator = (page) => page.getByText(/^You are about to discard/)
const caption: (page: Page, text: string) => Locator = (page, text) =>
  page.getByText(text, { exact: true })

/** The first page of a run can take a while: the dev server reloads it once it has seen it all. */
const cardsAreDealt: () => Promise<void> = () =>
  expect(caption(alice, "Bottom card")).toHaveCSS("opacity", "1", { timeout: 20_000 })

/** The cards of the row that have been turned over. */
const dealtCards: (page: Page) => Locator = (page) =>
  page.locator(isNewLook ? "ol .turning:not(.closed)" : "li.slot.dealt")

const presidentHand: (policies: string) => Record<string, unknown> = (presidentPolicies) =>
  gameInProgress({
    status: "legislativeSession",
    subStatus: "legislativeSession_presidentDiscardingPolicy",
    currentSession: {
      presidentId: ALICE.uid,
      chancellorId: BOB.uid,
      hasSucceeded: true,
      presidentPolicies,
    },
  })

const chancellorHand: (policies: string, overrides?: Record<string, unknown>) => unknown = (
  chancellorPolicies,
  overrides,
) =>
  gameInProgress({
    status: "legislativeSession",
    subStatus: "legislativeSession_chancellorDiscardingPolicy",
    currentSession: {
      presidentId: BOB.uid,
      chancellorId: ALICE.uid,
      hasSucceeded: true,
      chancellorPolicies,
    },
    ...overrides,
  })

test("the President's cards are dealt from the top of the pile, left to right, then captioned", async () => {
  const code: string = "700101"
  await db("PUT", `ongoingGames/${code}`, presidentHand("liberal,fascist,fascist"))
  // Every state the row goes through: which cards are dealt, and whether the captions show
  await alice.addInitScript((isNewLook) => {
    const states: string[] = ((window as any).rowStates = [])
    const isDealt: (slot: Element) => boolean = (slot) =>
      isNewLook
        ? slot.querySelector(".turning:not(.closed)") !== null
        : slot.classList.contains("dealt")
    const hasCaption: (slot: Element) => boolean = (slot) =>
      isNewLook
        ? slot.querySelector(":scope > .shown") !== null
        : slot.querySelector("span")?.classList.contains("opacity-0") !== true
    const record: () => void = () => {
      const slots: Element[] = [...document.querySelectorAll(isNewLook ? "ol > li" : "li.slot")]
      if (slots.length === 0) return
      const state: string = slots
        .map((slot) => (isDealt(slot) ? "dealt" : "pile") + (hasCaption(slot) ? "+caption" : ""))
        .join(" ")
      if (states[states.length - 1] !== state) states.push(state)
    }
    new MutationObserver(record).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
    })
  }, isNewLook)
  await enterGame(alice, code, "/gameplay")

  await cardsAreDealt()
  expect(await alice.evaluate(() => (window as any).rowStates)).toEqual([
    "pile pile pile",
    "dealt pile pile",
    "dealt dealt pile",
    // The new look writes the captions as the last card turns over
    ...(isNewLook ? [] : ["dealt dealt dealt"]),
    "dealt+caption dealt+caption dealt+caption",
  ])

  const names: (string | null)[] = await cards(alice).evaluateAll((all) =>
    all.map((one) => one.getAttribute("aria-label")),
  )
  expect(names).toEqual([
    "Discard the top card, a liberal policy",
    "Discard the middle card, a fascist policy",
    "Discard the bottom card, a fascist policy",
  ])

  const lefts: number[] = await cards(alice).evaluateAll((all) =>
    all.map((one) => one.getBoundingClientRect().left),
  )
  expect(lefts).toEqual([...lefts].sort((a, b) => a - b))
  await expect(caption(alice, "Top card")).toBeVisible()
  await expect(caption(alice, "Middle card")).toBeVisible()
})

test("the President is asked to confirm, can go back, and only Yes discards", async () => {
  // The game of the test before
  await card(alice, "middle card, a fascist policy").click()
  await expect(question(alice)).toHaveText(
    "You are about to discard a fascist policy and pass a liberal and a fascist policy to your Chancellor.",
  )
  await button(alice, "Back").click()

  // The cards are already laid out: they aren't dealt a second time
  await expect(cards(alice)).toHaveCount(3)
  expect(await dealtCards(alice).count()).toBe(3)
  await expect(question(alice)).toHaveCount(0)
  expect(await actionCalls()).toHaveLength(0)

  await card(alice, "top card, a liberal policy").click()
  await expect(question(alice)).toHaveText(
    "You are about to discard a liberal policy and pass 2 fascist policies to your Chancellor.",
  )
  await button(alice, "Yes").click()
  await until(async () => (await actionCalls()).length > 0, "the discard")
  const calls: { body: any }[] = await actionCalls()
  expect(calls).toHaveLength(1)
  expect(calls[0].body.action).toEqual({ type: "discard", policy: "liberal" })
})

test("a double tap on a card only opens the question", async () => {
  const code: string = "700102"
  await db("PUT", `ongoingGames/${code}`, presidentHand("liberal,fascist,liberal"))
  await enterGame(alice, code, "/gameplay")
  await cardsAreDealt()

  // Where "Yes" will be, once the question is there
  await card(alice, "top card, a liberal policy").click()
  await expect(question(alice)).toBeVisible()
  await expect(button(alice, "Yes")).toBeVisible()
  await sleep(600)
  const yes: { x: number; y: number; width: number; height: number } | null = await button(
    alice,
    "Yes",
  ).boundingBox()
  if (yes === null) throw new Error("no Yes button")
  await button(alice, "Back").click()
  await sleep(600)

  await card(alice, "top card, a liberal policy").click()
  await alice.mouse.click(yes.x + yes.width / 2, yes.y + yes.height / 2)
  await sleep(600)
  await expect(question(alice)).toBeVisible()
  expect(await actionCalls()).toHaveLength(0)
})

test("a discard that fails keeps the question open, to answer again with the same id", async () => {
  // The question of the test before
  await failApi("action", 503, "GAME_PAUSED")
  await button(alice, "Yes").click()
  await expect(alice.getByRole("alert")).toBeVisible({ timeout: 25_000 })
  await expect(question(alice)).toBeVisible()
  const failed: { body: any }[] = await actionCalls()

  await resetApi()
  await button(alice, "Yes").click()
  await until(async () => (await actionCalls()).length > 0, "the discard, sent again")
  const again: { body: any }[] = await actionCalls()
  expect(again[0].body.action).toEqual({ type: "discard", policy: "liberal" })
  expect(again[0].body.actionId).toBe(failed[0].body.actionId)
})

test("going back after a discard that failed takes 'Try again' away, as it would send the first card", async () => {
  // The question of the test before
  await failApi("action", 409, "WRONG_PHASE")
  await button(alice, "Yes").click()
  await expect(alice.getByRole("alert")).toBeVisible()
  await button(alice, "Back").click()
  await expect(alice.getByRole("alert")).toHaveCount(0)
})

test("with reduced motion, the row is there at once", async ({ browser }) => {
  const context: BrowserContext = await browser.newContext({ reducedMotion: "reduce" })
  const page: Page = await context.newPage()
  await signIn(page, ALICE)
  // Counts the cards that move, from the first frame
  await page.addInitScript(() => {
    ;(window as any).moves = 0
    document.addEventListener("transitionrun", (event) => {
      // In today's look, then in the new one
      const isCard: boolean = (event.target as Element).matches(
        "li.slot, li.slot .card, ol > li .turning, ol > li .turning *",
      )
      if (isCard && event.propertyName === "transform") (window as any).moves++
    })
  })
  await enterGame(page, "700102", "/gameplay")
  await expect(caption(page, "Bottom card")).toHaveCSS("opacity", "1")
  expect(await page.evaluate(() => (window as any).moves)).toBe(0)
  await context.close()
})

test("the Chancellor is told which policy they are about to enact", async () => {
  const code: string = "700103"
  await db("PUT", `ongoingGames/${code}`, chancellorHand("fascist,liberal"))
  await enterGame(alice, code, "/gameplay")
  await cardsAreDealt()
  await expect(caption(alice, "Middle card")).toHaveCount(0)
  await expect(button(alice, "Ask for Veto")).toHaveCount(0)

  await card(alice, "top card, a fascist policy").click()
  await expect(question(alice)).toHaveText(
    "You are about to discard a fascist policy and enact a liberal policy.",
  )
  await button(alice, "Yes").click()
  await until(async () => (await actionCalls()).length > 0, "the discard")
  expect((await actionCalls())[0].body.action).toEqual({ type: "discard", policy: "fascist" })
})

test("the Chancellor can still ask for a veto once 5 fascist policies are enacted", async () => {
  const code: string = "700104"
  const board: Record<string, number> = { liberal: 0, fascist: 5 }
  await db(
    "PUT",
    `ongoingGames/${code}`,
    chancellorHand("fascist,fascist", { policies: { drawPile: "liberal,liberal,fascist", board } }),
  )
  await enterGame(alice, code, "/gameplay")
  await button(alice, "Ask for Veto").click()
  await until(async () => (await actionCalls()).length > 0, "the veto request")
  expect((await actionCalls())[0].body.action).toEqual({ type: "proposeVeto" })
})

test("the other players only see the back of the cards", async () => {
  const code: string = "700105"
  await db("PUT", `ongoingGames/${code}`, presidentHand("liberal,fascist,fascist"))
  await enterGame(bob, code, "/gameplay")
  await expect(bob.getByText("The President is discarding 1 policy")).toBeVisible()
  await expect(cards(bob)).toHaveCount(0)
  await expect(bob.locator(".bg-policy-liberal, .bg-policy-fascist")).toHaveCount(0)
  await expect(bob.getByLabel(/^(Liberal|Fascist) policy$/)).toHaveCount(0)

  // Clicked in its center, which the window's content must not cover
  await bob.getByRole("button", { name: "Minimize" }).click()
  await expect(bob.getByText("The President is discarding 1 policy")).toHaveCount(0)
})
