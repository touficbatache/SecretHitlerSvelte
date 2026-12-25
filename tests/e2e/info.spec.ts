import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  actionCalls,
  ALICE,
  BOB,
  db,
  enterGame,
  gameInProgress,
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

/** A playful button: its label is drawn twice, so its name reads "Label Label". */
const playfulButton: (within: Locator | Page, label: string) => Locator = (within, label) =>
  within.getByRole("button", { name: new RegExp(`^${label}( ${label})?$`) })

/** The window with this title. */
const windowTitled: (page: Page, title: string) => Locator = (page, title) =>
  page.locator(".z-max").filter({ has: page.getByRole("heading", { name: title, exact: true }) })

const rules: (page: Page) => Locator = (page) => windowTitled(page, "How to play")

async function close(window: Locator): Promise<void> {
  await window.getByRole("button", { name: "Close" }).click()
  await expect(window).toHaveCount(0)
}

/** The board's "Game info" button: the page has one for phones and one for large screens. */
const gameInfo: (page: Page) => Locator = (page) =>
  page.locator('button[title="Game info"]:visible')

/** A game where alice, the President, has to choose her Chancellor. */
const aliceNominates: () => Record<string, unknown> = () =>
  gameInProgress({ currentSession: { presidentId: ALICE.uid } })

test("the rules and About open from the home page's menu", async () => {
  await alice.goto("/")
  await alice.getByRole("button", { name: "Menu" }).click()
  await playfulButton(alice, "How to play").click()
  await expect(rules(alice).getByText("win when 5 liberal policies are enacted")).toBeVisible()
  // Nothing to point out: there is no game
  await expect(rules(alice).getByText("This game")).toHaveCount(0)
  await close(rules(alice))

  await alice.getByRole("button", { name: "Menu" }).click()
  await playfulButton(alice, "About").click()
  await expect(windowTitled(alice, "About").getByText("Goat, Wolf, & Cabbage")).toBeVisible()
  await close(windowTitled(alice, "About"))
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
  const nomination: Locator = alice.locator(".z-max").filter({ hasText: "Choose your Chancellor" })
  await nomination.getByRole("button", { name: "carol" }).click()

  await gameInfo(alice).click()
  await playfulButton(alice, "How to play").click()
  await expect(rules(alice).locator('[aria-current="true"]')).toContainText("5 or 6 players")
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
  await playfulButton(phone, "Minimize").click()
  await gameInfo(phone).click()
  await playfulButton(phone, "How to play").click()
  await expect(rules(phone)).toBeVisible()

  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "election_voting",
    currentSession: { presidentId: "carol", chancellorId: "dave" },
  })
  // The rules stay open over the vote, down to their last line
  const vote: Locator = phone.locator(".z-max").filter({ has: playfulButton(phone, "Vote") })
  await expect(vote).toBeVisible()
  const officialRules: Locator = rules(phone).getByRole("link", { name: "official rules" })
  await officialRules.scrollIntoViewIfNeeded()
  // A trial click checks that nothing covers it
  await officialRules.click({ trial: true })
  await close(rules(phone))

  await phone.locator("button:has(.bg-card-ballot-ja)").click()
  await playfulButton(vote, "Vote").click()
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
  await expect(highlighted).toContainText("2nd: Investigation")
  await close(rules(alice))
})

test("About can be read signed out, and links to the game, the licence and the source", async ({
  browser,
}) => {
  const visitor: Page = await (await browser.newContext()).newPage()
  await visitor.goto("/login")
  await visitor.getByRole("button", { name: "About this game" }).click()
  const about: Locator = windowTitled(visitor, "About")
  await expect(about).toBeVisible()
  const links: { href: string | null; target: string | null }[] = await about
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
  await close(about)
  await expect(visitor.getByRole("button", { name: "Send OTP" })).toBeVisible()
  await visitor.context().close()
})
