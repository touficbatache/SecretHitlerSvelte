import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  actionCalls,
  ALICE,
  ballotToPick,
  BOB,
  db,
  enterGame,
  gameInfo,
  gameInProgress,
  isNewLook,
  openMenu,
  pickingPlace,
  playerToPick,
  playfulButton,
  resetApi,
  signIn,
  type TestUser,
  until,
} from "./helpers"

/*
 * The "How to play" and "About" windows. They only show text: what matters is that they open from
 * everywhere, and leave the page behind them as it was.
 */

let alice: Page

async function playerPage(browser: Browser, user: TestUser): Promise<Page> {
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user)
  return page
}

test.beforeAll(async ({ browser }) => {
  alice = await playerPage(browser, ALICE)
})

test.beforeEach(async () => {
  await resetApi()
})

/** The window with this title. */
const windowTitled: (page: Page, title: string) => Locator = (page, title) =>
  page.locator(".z-max").filter({ has: page.getByRole("heading", { name: title, exact: true }) })

const rules: (page: Page) => Locator = (page) => windowTitled(page, "How to play")
const about: (page: Page) => Locator = (page) => windowTitled(page, "About this game")

async function close(window: Locator): Promise<void> {
  await window.getByRole("button", { name: "Close" }).click()
  await expect(window).toHaveCount(0)
}

/** A game where alice, the President, has to choose her Chancellor. */
const aliceNominates: () => Record<string, unknown> = () =>
  gameInProgress({ currentSession: { presidentId: ALICE.uid } })

test("the rules open from the home page's menu, and About from their last line", async () => {
  await alice.goto("/")
  await openMenu(alice)
  await playfulButton(alice, "How to play").click()
  await expect(rules(alice).getByText("meaning 5 liberal policies are enacted")).toBeVisible()
  // Nothing to point out: there is no game
  await expect(rules(alice).getByText("This game", { exact: true })).toHaveCount(0)
  await rules(alice).getByRole("button", { name: "About this game" }).click()
  await expect(about(alice).getByText("Goat, Wolf, & Cabbage")).toBeVisible()
  await expect(rules(alice)).toHaveCount(0)
  // Its arrow goes back to the rules, from their first line
  await about(alice).getByRole("button", { name: "Back" }).click()
  await expect(rules(alice).getByText("each player gets a secret role")).toBeInViewport()
  await expect(rules(alice).getByRole("button", { name: "Back" })).toHaveCount(0)

  // Closed from About, they open on the rules the next time
  await rules(alice).getByRole("button", { name: "About this game" }).click()
  await close(about(alice))
  await openMenu(alice)
  await playfulButton(alice, "How to play").click()
  await close(rules(alice))
})

test("each part of the rules has its drawing, only in the new look and only for the eyes", async ({
  browser,
}) => {
  // 318 pixels is the width they are laid out in: a narrow phone gets them smaller
  for (const width of [320, 1280]) {
    const page: Page = await (
      await browser.newContext({ viewport: { width, height: 700 } })
    ).newPage()
    await signIn(page, ALICE)
    await page.goto("/")
    await openMenu(page)
    await playfulButton(page, "How to play").click()
    await expect(rules(page).getByText("the President peeks at the next 3 policies")).toBeVisible()
    const drawings: Locator = rules(page).locator(".drawing")
    await expect(drawings).toHaveCount(isNewLook ? 18 : 0)
    await expect(rules(page).locator('.drawing:not([aria-hidden="true"])')).toHaveCount(0)
    // Nothing is wider than the window
    const text: Locator = rules(page).getByText("The game is played in rounds.")
    const isTooWide: boolean = await text.evaluate((element) => {
      let scroller: HTMLElement | null = element.parentElement
      while (scroller && getComputedStyle(scroller).overflowY !== "auto") {
        scroller = scroller.parentElement
      }
      return scroller === null || scroller.scrollWidth > scroller.clientWidth
    })
    expect(isTooWide).toBe(false)
    await page.context().close()
  }
})

test("the rules open from the waiting room", async () => {
  const code: string = "700060"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({ status: "waiting", subStatus: null, currentSession: null, startedAt: null }),
  )
  await enterGame(alice, code, "/waitingRoom")
  await alice.getByRole("button", { name: "How to play" }).click()
  await expect(rules(alice)).toBeVisible()
  await close(rules(alice))
  expect(new URL(alice.url()).pathname).toBe("/waitingRoom")
})

test("the rules open over a move window, which still works once they are closed", async () => {
  const code: string = "700061"
  await db("PUT", `ongoingGames/${code}`, aliceNominates())
  await enterGame(alice, code, "/gameplay")
  const nomination: Locator = pickingPlace(alice, "Choose your Chancellor")
  await playerToPick(nomination, "carol").click()

  await gameInfo(alice).click()
  await playfulButton(alice, "How to play").click()
  await expect(rules(alice).locator('[aria-current="true"]')).toContainText("5 or 6 players")
  await expect(rules(alice).locator("td.of-game")).toHaveText([
    "–",
    "–",
    "Policy peek",
    "Execution",
    "Execution",
  ])
  // Only the rules are left over the move window
  await expect(alice.getByText("Game info")).toHaveCount(0)
  await close(rules(alice))

  // The choice made before reading is still there
  await playfulButton(nomination, "Nominate").click()
  await until(async () => (await actionCalls()).length === 1, "the nomination")
  expect((await actionCalls())[0].body.action).toEqual({ type: "nominate", chancellorId: "carol" })
})

test("on a phone, a move that arrives while reading the rules is there once they are closed", async ({
  browser,
}) => {
  const code: string = "700062"
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  const phone: Page = await (
    await browser.newContext({ viewport: { width: 375, height: 667 } })
  ).newPage()
  await signIn(phone, BOB)
  await enterGame(phone, code, "/gameplay")
  // In the new look, nothing is over the button yet
  if (!isNewLook) await playfulButton(phone, "Minimize").click()
  await gameInfo(phone).click()
  await playfulButton(phone, "How to play").click()
  await expect(rules(phone)).toBeVisible()

  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "election_voting",
    currentSession: { presidentId: "carol", chancellorId: "dave" },
  })
  // The rules stay open over the vote, down to their last line
  await expect(ballotToPick(phone, "ja")).toBeVisible()
  const officialRules: Locator = rules(phone).getByRole("link", { name: "official rules" })
  await officialRules.scrollIntoViewIfNeeded()
  // A trial click checks that nothing covers it
  await officialRules.click({ trial: true })
  await close(rules(phone))

  await ballotToPick(phone, "ja").click()
  await playfulButton(phone, "Vote").click()
  await until(async () => (await actionCalls()).length === 1, "the vote")
  expect((await actionCalls())[0].body.action).toEqual({ type: "vote", ja: true })
  await phone.context().close()
})

test("in a 7-player game, the rules point out the powers for 7 or 8 players", async () => {
  const code: string = "700063"
  const game: any = gameInProgress({ gameType: "sevenEight" })
  game.players.push(
    { id: "frank", name: "frank", role: "liberal", assetReference: "liberal_4" },
    { id: "grace", name: "grace", role: "fascist", assetReference: "fascist_lizard" },
  )
  await db("PUT", `ongoingGames/${code}`, game)
  await enterGame(alice, code, "/gameplay")
  await gameInfo(alice).click()
  await playfulButton(alice, "How to play").click()
  const highlighted: Locator = rules(alice).locator('[aria-current="true"]')
  await expect(highlighted).toHaveCount(1)
  await expect(highlighted).toContainText("7 or 8 players")
  await expect(rules(alice).locator("td.of-game")).toHaveText([
    "–",
    "Investigation",
    "Special election",
    "Execution",
    "Execution",
  ])
  await close(rules(alice))
})

test("About can be read signed out, and links to the game, the licence and the source", async ({
  browser,
}) => {
  const visitor: Page = await (await browser.newContext()).newPage()
  await visitor.goto("/")
  if (!isNewLook) await playfulButton(visitor, "Menu").click()
  await playfulButton(visitor, "How to play").click()
  await visitor.getByRole("button", { name: "About this game" }).click()
  await expect(about(visitor)).toBeVisible()
  const links: { href: string | null; target: string | null }[] = await about(visitor)
    .getByRole("link")
    .evaluateAll((all) =>
      all.map((link) => ({ href: link.getAttribute("href"), target: link.getAttribute("target") })),
    )
  expect(links.map(({ href }) => href)).toEqual([
    "https://www.secrethitler.com",
    "https://creativecommons.org/licenses/by-nc-sa/4.0/",
    "https://github.com/touficbatache/SecretHitlerSvelte",
    "https://github.com/touficbatache/SecretHitlerFirebase",
  ])
  // They open beside the app, which stays where it is
  expect(links.every(({ target }) => target === "_blank")).toBe(true)
  await close(about(visitor))
  await expect(playfulButton(visitor, "Create game")).toBeVisible()
  await visitor.context().close()
})
