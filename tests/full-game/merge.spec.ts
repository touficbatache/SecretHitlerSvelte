import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  accountOf,
  createEmailUser,
  createPhoneUser,
  emailOf,
  gameInProgress,
  isNewLook,
  playfulButton,
  rawDb,
  screen,
  signIn,
  type TestUser,
  typeEmail,
} from "../e2e/helpers"

/*
 * Merges the two accounts of a player with the real API. Every other case is in
 * tests/e2e/merge.spec.ts, with a fake one.
 */

const MERGE: string = "Put your two accounts together?"
const DAY_MS: number = 24 * 60 * 60 * 1000

/** A game of these players, as the API stores it, in their Game history. Returns its path. */
async function addGame(
  code: string,
  users: TestUser[],
  { daysAgo, ...overrides }: { daysAgo: number; status?: string; subStatus?: string },
): Promise<string> {
  const createdAt: number = Date.now() - daysAgo * DAY_MS
  const game: any = gameInProgress({
    status: "gameEnded",
    subStatus: "gameEnded_liberal",
    ...overrides,
    createdAt,
    startedAt: createdAt,
    updatedAt: createdAt,
    rev: 1,
  })
  users.forEach(({ uid, name }, i) => (game.players[i] = { ...game.players[i], id: uid, name }))
  game.connected = { carol: false }
  const { startedAt, visibility, status, subStatus, rev } = game
  const entry: Record<string, unknown> = {
    code,
    createdAt,
    startedAt,
    visibility,
    status,
    subStatus,
    rev,
    playerCount: 5,
  }
  await rawDb("PUT", `ongoingGames/${code}`, game)
  for (const { uid } of users) await rawDb("PUT", `userGames/${uid}/${createdAt}-${code}`, entry)
  return `ongoingGames/${code}`
}

async function start(browser: Browser): Promise<{ page: Page; user: TestUser; other: TestUser }> {
  const user: TestUser = await createPhoneUser("alma")
  const other: TestUser = await createEmailUser("otto")
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user)
  await screen(page, "Add your email").waitFor()
  return { page, user, other }
}

/** The rows of the Game history. */
async function historyRows(page: Page): Promise<Locator> {
  await page.goto("/history")
  const rows: Locator = page.locator(isNewLook ? "main li" : "tbody tr")
  await rows.first().waitFor()
  return rows
}

test("two accounts of a player become one, with the games of both in its history", async ({
  browser,
}) => {
  const { page, user, other } = await start(browser)
  await addGame("800101", [user], { daysAgo: 3 })
  await addGame("800102", [other], { daysAgo: 2 })
  const played: string = await addGame("800103", [other], {
    daysAgo: 0,
    status: "election",
    subStatus: "election_voting",
  })
  expect(await (await historyRows(page)).count()).toBe(1)
  await page.goto("/")

  await typeEmail(page, emailOf(other))
  await screen(page, "One of your accounts is in a game").waitFor()
  await expect(page.getByText(`Account of ${emailOf(other)}: 1 unfinished game.`)).toBeVisible()
  await rawDb("PATCH", played, { status: "gameEnded", subStatus: "gameEnded_liberal" })
  await playfulButton(page, "Try again").click()

  await screen(page, MERGE).waitFor()
  await expect(page.getByText("Phone account: 1 game")).toBeVisible()
  await expect(page.getByText(`Account of ${emailOf(other)}: 2 games`)).toBeVisible()
  await playfulButton(page, "Merge").click()
  await screen(page, "Your accounts are merged").waitFor()
  expect(await accountOf(other.uid)).toBeUndefined()
  expect(await accountOf(user.uid)).toMatchObject({
    email: emailOf(other),
    emailVerified: true,
    displayName: "alma",
    phoneNumber: user.phoneNumber,
  })
  // The other account's name stays in its games
  expect(await rawDb("GET", `${played}/players/0`)).toMatchObject({ id: user.uid, name: "otto" })

  await playfulButton(page, "Continue").click()
  await expect(page.locator("#nickname")).toHaveValue("alma")
  await expect(await historyRows(page)).toHaveCount(3)
  await page.context().close()
})

test("after a game that both accounts played, the player keeps one of them", async ({
  browser,
}) => {
  const { page, user, other } = await start(browser)
  await addGame("800104", [user, other], { daysAgo: 2 })
  await addGame("800105", [other], { daysAgo: 2 })
  await typeEmail(page, emailOf(other))
  await screen(page, "These accounts can't be merged").waitFor()
  await expect(page.getByText("They were in the same game once")).toBeVisible()
  await playfulButton(page, "Keep email account").click()
  await expect(page.getByText("You'll lose its history of 1 game")).toBeVisible()
  await playfulButton(page, "Delete and continue").click()

  await expect(page.locator("#nickname")).toHaveValue("otto")
  expect(await accountOf(user.uid)).toBeUndefined()
  await expect(await historyRows(page)).toHaveCount(2)
  await page.context().close()
})
