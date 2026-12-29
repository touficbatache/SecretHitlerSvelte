import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import type { Companion, PlayerRecord, Score, Stats } from "../../src/lib/stats"

import {
  ALICE,
  apiCalls,
  expectFitsSmallPhones,
  failApi,
  isNewLook,
  openProfile,
  playfulButton,
  resetApi,
  screen,
  setGamesForSelf,
  setStats,
  signIn,
} from "./helpers"

/* The statistics in My profile, the leaderboard, and the profiles of the other players. */

test.skip(!isNewLook, "only the new look has them")

test.beforeEach(async () => {
  await resetApi()
})

type Size = { width: number; height: number }
const PHONE: Size = { width: 390, height: 797 }
const COMPUTER: Size = { width: 1280, height: 800 }

const score: (won: number, lost: number) => Score = (won, lost) => ({ won, lost })
const other: (name: string, theirs: Score, together: Score, against: Score) => Companion = (
  name,
  theirs,
  together,
  against,
) => ({ id: `${name}-uid`, name, theirs, together, against })

const RECORD: PlayerRecord = {
  liberal: score(5, 2),
  fascist: score(1, 1),
  hitler: score(0, 1),
  streak: 1,
  bestStreak: 3,
  electedAsHitler: 0,
  executedHitler: 1,
  timesExecuted: 2,
}
const STATS: Stats = {
  record: RECORD,
  players: [
    other("bruno", score(7, 1), score(5, 1), score(0, 2)),
    other("carla", score(2, 4), score(1, 0), score(4, 1)),
    other("dora", score(1, 0), score(1, 0), score(0, 0)),
  ],
}
const BRUNO: PlayerRecord = { ...RECORD, liberal: score(20, 10), fascist: score(4, 0) }

const profile: (page: Page, name: string) => Locator = (page, name) =>
  page.getByRole("region", { name, exact: true })
const pathOf: (page: Page) => string = (page) => new URL(page.url()).pathname

async function start(browser: Browser, viewport: Size): Promise<Page> {
  const page: Page = await (await browser.newContext({ viewport })).newPage()
  await signIn(page, ALICE)
  return page
}

for (const [device, viewport] of [
  ["a phone", PHONE],
  ["a computer", COMPUTER],
] as const) {
  test(`on ${device}, My profile leads to the leaderboard and to a player, and back`, async ({
    browser,
  }) => {
    await setStats(STATS, { "bruno-uid": BRUNO })
    const page: Page = await start(browser, viewport)
    if (viewport === PHONE) await openProfile(page)
    else await page.getByRole("button", { name: /Open your profile$/ }).click()

    const own: Locator = profile(page, "My profile")
    await expect(own.locator(".games-played b")).toHaveText("9")
    await expect(own.getByText("5 won, 2 lost")).toBeVisible()
    await expect(own.getByText("6 won, 3 lost")).toBeVisible()
    await expect(own.getByText("67%")).toBeVisible()
    await expect(own.getByText("win in a row now")).toBeVisible()
    await expect(own.getByText("time you executed Hitler")).toBeVisible()
    await expect(own.getByText("8 games together")).toBeVisible()
    await expect(own.getByText("5 wins in 6 games as a team")).toBeVisible()
    // Carla lost most of the games against Alice, but nobody else played 5 of them
    await expect(own.getByText("beat you 1 time out of 5")).toBeVisible()

    await playfulButton(page, "Show leaderboard").click()
    await expect(screen(page, "Leaderboard")).toBeFocused()
    const lines: Locator = profile(page, "Leaderboard").getByRole("listitem")
    await expect(lines).toHaveText([/bruno.*88%/s, /alice.*you.*67%/s, /carla.*33%/s, /dora/])
    // Nothing opens from their own line
    await expect(lines.nth(1).getByRole("button")).toHaveCount(0)

    await lines.first().getByRole("button").click()
    await expect(screen(page, "Player profile")).toBeFocused()
    const theirs: Locator = profile(page, "Player profile")
    await expect(theirs.getByText("You and bruno")).toBeVisible()
    await expect(theirs.locator(".games-played b")).toHaveText("34")
    await expect(theirs.getByText("bruno won 2")).toBeVisible()
    await expect(theirs.getByText("24 won, 10 lost")).toBeVisible()
    await expect(theirs.getByText("times they were executed")).toBeVisible()
    await expect(playfulButton(page, "Edit your nickname")).toHaveCount(0)

    // The button and the browser's own one do the same
    await playfulButton(page, "Back").click()
    await expect(screen(page, "Leaderboard")).toBeFocused()
    await page.goBack()
    await expect(screen(page, "My profile")).toBeFocused()
    expect(pathOf(page)).toBe("/profile")
    expect((await apiCalls()).filter(({ endpoint }) => endpoint === "getStats")).toHaveLength(1)
    await page.context().close()
  })
}

test("closing a player's profile goes home, and going back doesn't open it again", async ({
  browser,
}) => {
  await setStats(STATS, { "bruno-uid": BRUNO })
  const page: Page = await start(browser, COMPUTER)
  await openProfile(page)
  await playfulButton(page, "Show leaderboard").click()
  await profile(page, "Leaderboard").getByRole("button", { name: /bruno/ }).click()
  await expect(screen(page, "Player profile")).toBeFocused()
  await playfulButton(page, "Close").click()
  await expect(page.getByRole("heading", { level: 1, name: /profile|Leaderboard/ })).toHaveCount(0)
  await expect.poll(() => pathOf(page)).toBe("/")
  await page.goBack()
  await expect(screen(page, "Player profile")).toHaveCount(0)
  await page.context().close()
})

test("after the first games, what needs more of them says so", async ({ browser }) => {
  await setStats({
    record: { ...RECORD, fascist: score(0, 0), hitler: score(0, 0) },
    players: [other("dora", score(1, 1), score(1, 1), score(0, 0))],
  })
  const page: Page = await start(browser, PHONE)
  await openProfile(page)
  const own: Locator = profile(page, "My profile")
  await expect(own.getByText("never yet")).toHaveCount(2)
  await expect(own.getByText("After 5 games on the same team")).toBeVisible()
  await expect(own.getByText("After 5 games against each other")).toBeVisible()
  await playfulButton(page, "Show leaderboard").click()
  await expect(page.getByText("They join the list after 5 games with you.")).toBeVisible()
  await expect(profile(page, "Leaderboard").getByRole("listitem")).toHaveText([/dora/])
  await page.context().close()
})

test("before the first finished game, My profile leads to one", async ({ browser }) => {
  const page: Page = await start(browser, PHONE)
  await openProfile(page)
  await expect(page.getByText("show up here after your first game")).toBeVisible()
  await expect(playfulButton(page, "Create game")).toBeVisible()
  await expect(playfulButton(page, "Show game history")).toHaveCount(0)
  await expect(playfulButton(page, "Show leaderboard")).toHaveCount(0)
  await expect(page.locator(".games-played")).toHaveCount(0)

  // A game that isn't finished is in the history
  await setGamesForSelf([
    {
      code: "700303",
      createdAt: Date.now(),
      startedAt: Date.now(),
      playerCount: 5,
      visibility: "private",
      status: "election",
    },
  ])
  await page.reload()
  await expect(playfulButton(page, "Show game history")).toBeVisible()
  await page.context().close()
})

test("what couldn't be loaded can be tried again", async ({ browser }) => {
  await setStats(STATS, { "bruno-uid": BRUNO })
  await failApi("getStats", 403, undefined, { times: 1 })
  await failApi("getPlayerStats", 403, undefined, { times: 1 })
  const page: Page = await start(browser, COMPUTER)
  await openProfile(page)
  await expect(page.getByRole("alert")).toContainText("Couldn't load your statistics.")
  await playfulButton(page, "Try again").click()
  await profile(page, "My profile")
    .getByRole("button", { name: /Most played with/ })
    .click()
  await expect(page.getByRole("alert")).toHaveText("Couldn't load their record.")
  await expect(page.getByText("You and bruno")).toBeVisible()
  await playfulButton(page, "Try again").click()
  await expect(page.getByText("24 won, 10 lost")).toBeVisible()
  await page.context().close()
})

test("on small phones, the last button of My profile can be reached", async ({ browser }) => {
  await setStats(STATS)
  const page: Page = await start(browser, PHONE)
  await openProfile(page)
  await expect(playfulButton(page, "Show leaderboard")).toBeVisible()
  await expectFitsSmallPhones(page, playfulButton(page, "Show leaderboard"))
  await page.context().close()
})
