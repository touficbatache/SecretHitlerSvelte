import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  ALICE,
  apiCalls,
  BOB,
  board,
  db,
  enterGame,
  gameInProgress,
  isNewLook,
  rawDb,
  resetApi,
  SAM,
  signIn,
  type TestUser,
} from "./helpers"

/*
 * The reactions of the players: written in the database by each app, checked by its rules, and only
 * in the new look. Alice and bob play, and sam watches.
 */

test.describe.configure({ mode: "serial" })

const CODE: string = "720072"
const PHONE: { width: number; height: number } = { width: 390, height: 844 }
const COMPUTER: { width: number; height: number } = { width: 1280, height: 800 }
/** How long a reaction shows. */
const REACTION_MS: number = 2300

let alice: Page
let bob: Page

async function playerPage(browser: Browser, user: TestUser): Promise<Page> {
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user)
  return page
}

test.beforeAll(async ({ browser }) => {
  ;[alice, bob] = await Promise.all([playerPage(browser, ALICE), playerPage(browser, BOB)])
})

test.beforeEach(async () => {
  await resetApi()
})

const reactButton: (page: Page) => Locator = (page) =>
  page.getByRole("button", { name: "React", exact: true })
const panel: (page: Page) => Locator = (page) => page.getByRole("region", { name: "Reactions" })
const reaction: (page: Page, words: string) => Locator = (page, words) =>
  page.locator(".reaction").filter({ hasText: words })

async function react(page: Page, words: string): Promise<void> {
  await reactButton(page).click()
  await panel(page).getByRole("button", { name: words }).click()
}

/** Those who hold policies can't react: what they say would tell what they drew. */
const DRAWING: Record<string, unknown> = {
  status: "legislativeSession",
  subStatus: "legislativeSession_presidentDiscardingPolicy",
  currentSession: {
    presidentId: ALICE.uid,
    chancellorId: "eve",
    presidentPolicies: "liberal,fascist,fascist",
  },
}

test("the old look has no reactions", async () => {
  test.skip(isNewLook, "only in the old look")
  await db("PUT", `ongoingGames/${CODE}`, gameInProgress())
  await enterGame(alice, CODE, "/gameplay")
  await rawDb("PUT", `reactions/${CODE}/${BOB.uid}`, { name: "bravo", at: Date.now() })
  await alice.waitForTimeout(500)
  await expect(reactButton(alice)).toHaveCount(0)
  await expect(alice.locator(".reaction")).toHaveCount(0)
})

test.describe("in the new look", () => {
  test.skip(!isNewLook, "only in the new look")

  test("a player reacts, and the others see it for 2.3 seconds", async () => {
    await db("PUT", `ongoingGames/${CODE}`, gameInProgress())
    await bob.setViewportSize(PHONE)
    await Promise.all([enterGame(alice, CODE, "/gameplay"), enterGame(bob, CODE, "/gameplay")])
    await resetApi()

    await reactButton(alice).click()
    await expect(panel(alice).getByRole("button")).toHaveText([
      "Trust me",
      "Liar!",
      "Not me!",
      "I had no choice!",
      "Hmm…",
      "Bravo",
      "What?!",
      "Hurry up!",
    ])
    await panel(alice).getByRole("button", { name: "Liar!" }).click()
    await expect(panel(alice)).toHaveCount(0)
    await expect(reaction(alice, "Liar!")).toContainText("You")
    await expect(reaction(bob, "Liar!")).toContainText("alice")

    // The next one has to wait for the end of this one
    await expect(reactButton(alice)).toHaveAttribute("aria-disabled", "true")
    await reactButton(alice).click({ force: true })
    await expect(panel(alice)).toHaveCount(0)
    await expect(reaction(alice, "Liar!")).toHaveCount(0, { timeout: REACTION_MS + 1000 })
    await expect(reaction(bob, "Liar!")).toHaveCount(0, { timeout: 1000 })

    await react(alice, "Bravo")
    await expect(reaction(bob, "Bravo")).toBeVisible()
    // Nothing goes through the API, and only the last one is kept
    // The page of another test may still be open, and call it for its own game
    expect((await apiCalls()).filter(({ body }) => (body.code ?? CODE) === CODE)).toEqual([])
    expect(await rawDb("GET", `reactions/${CODE}`)).toEqual({
      [ALICE.uid]: { name: "bravo", at: expect.any(Number) },
    })
  })

  test("the panel closes with a click next to it, and with Escape", async () => {
    await reactButton(bob).click()
    await expect(panel(bob)).toBeVisible()
    // At the top: the panel is larger for a moment while it opens
    await bob.locator(".veil").click({ position: { x: 20, y: 20 } })
    await expect(panel(bob)).toHaveCount(0)

    await reactButton(bob).click()
    await bob.keyboard.press("Escape")
    await expect(panel(bob)).toHaveCount(0)
    await expect(reactButton(bob)).toBeFocused()
  })

  test("whoever comes back doesn't see the old ones", async () => {
    await rawDb("PUT", `reactions/${CODE}/${ALICE.uid}`, { name: "hmm", at: Date.now() - 5000 })
    await bob.reload()
    await expect(board(bob)).toBeVisible({ timeout: 20_000 })
    await bob.waitForTimeout(1000)
    await expect(bob.locator(".reaction")).toHaveCount(0)
    await react(alice, "Hmm…")
    await expect(reaction(bob, "Hmm…")).toBeVisible()
  })

  test("the President can't react with policies in hand, and sees the others between the boards", async () => {
    await db("PATCH", `ongoingGames/${CODE}`, DRAWING)
    await expect(alice.locator("[data-phase*=presidentDiscarding]")).toBeVisible()
    await expect(reactButton(alice)).toHaveCount(0)
    await react(bob, "Hurry up!")
    await expect(reaction(alice, "Hurry up!")).toContainText("bob")
    await expect(alice.locator(".lanes .reaction")).toHaveCount(1)
  })

  test("the button doesn't cover the discard pile, even on a small phone", async () => {
    for (const viewport of [PHONE, { width: 360, height: 740 }, { width: 320, height: 568 }]) {
      await bob.setViewportSize(viewport)
      const [button, pile] = await Promise.all(
        [reactButton(bob), bob.getByRole("img", { name: /^Discard pile/ })].map((place) =>
          place.boundingBox(),
        ),
      )
      if (button === null || pile === null) throw new Error("The button or the pile isn't there")
      const isApart: boolean =
        pile.x + pile.width <= button.x + 1 || pile.y + pile.height <= button.y + 1
      expect(isApart, `${viewport.width} px wide`).toBe(true)
    }
    await bob.setViewportSize(PHONE)
  })

  test("without a connection, nobody can react", async () => {
    await bob.context().setOffline(true)
    await expect(reactButton(bob)).toBeDisabled({ timeout: 20_000 })
    await bob.context().setOffline(false)
    await expect(reactButton(bob)).toBeEnabled({ timeout: 30_000 })
  })

  test("an executed player only has two reactions", async () => {
    const game: any = gameInProgress()
    const players: unknown[] = game.players.map((player: any) =>
      player.id === BOB.uid ? { ...player, isExecuted: true } : player,
    )
    await db("PATCH", `ongoingGames/${CODE}`, { ...game, players })
    await expect(alice.locator("[data-phase*=presidentChoosingChancellor]")).toBeVisible()
    await bob.getByRole("button", { name: "Keep watching" }).click()
    await reactButton(bob).click()
    await expect(panel(bob).getByRole("button")).toHaveText(["Bravo", "What?!"])
    await panel(bob).getByRole("button", { name: "What?!" }).click()
    await expect(reaction(alice, "What?!")).toBeVisible()
  })

  test("someone who watches sees the reactions, and can't send any", async ({ browser }) => {
    await db("PUT", `ongoingGames/${CODE}`, gameInProgress({ visibility: "public" }))
    const sam: Page = await playerPage(browser, SAM)
    await sam.goto(`/watch/${CODE}`)
    await expect(board(sam)).toBeVisible({ timeout: 20_000 })
    await expect(reactButton(sam)).toHaveCount(0)
    await react(alice, "Trust me")
    await expect(reaction(sam, "Trust me")).toBeVisible()
    await sam.context().close()
  })

  test('with "Reduce motion", a reaction only fades', async () => {
    await alice.setViewportSize(COMPUTER)
    await bob.emulateMedia({ reducedMotion: "reduce" })
    await expect(reaction(alice, "Trust me")).toHaveCount(0, { timeout: REACTION_MS + 1000 })
    await react(alice, "Not me!")
    const shown: Locator = reaction(bob, "Not me!")
    await expect(shown).toBeVisible()
    const names: string[] = await shown.evaluate((element) =>
      [element, element.querySelector("img") as Element].map(
        (part) => getComputedStyle(part).animationName,
      ),
    )
    expect(names[0]).toContain("fade")
    expect(names[1]).toBe("none")
    await bob.emulateMedia({ reducedMotion: null })
  })
})
