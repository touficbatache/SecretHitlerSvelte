import { expect, type Locator, type Page, test } from "@playwright/test"

import {
  actionCalls,
  ALICE,
  BOB,
  db,
  enterGame,
  gameInProgress,
  resetApi,
  signIn,
  until,
} from "./helpers"

/*
 * The four windows where the President picks a player. The players in them are pictures that
 * behave as buttons, so they must work with a click and from the keyboard. Nobody else on the page is
 * a button.
 */

const BOARD: Record<string, unknown> = {
  drawPile: "liberal,liberal,fascist,fascist,fascist",
  board: { liberal: 0, fascist: 3 },
}

interface PickingWindow {
  title: string
  code: string
  subStatus: string
  /** What the window says to the President, and to the others. */
  asks: string
  tellsOthers: string
  /** The button that sends the pick. */
  confirm: string
  /** The players to pick from, in their order in the window. */
  names: string[]
  /** What changes in the game to leave one of the players out of the window. */
  overrides?: Record<string, unknown>
  /** The move sent for this player. */
  move: (playerId: string) => Record<string, unknown>
}

const usePower: PickingWindow["move"] = (targetId) => ({ type: "usePower", targetId })

const WINDOWS: PickingWindow[] = [
  {
    title: "choosing a Chancellor",
    code: "700121",
    subStatus: "election_presidentChoosingChancellor",
    asks: "Choose your Chancellor",
    tellsOthers: "The President is choosing their Chancellor",
    confirm: "Nominate",
    // Eve was the last Chancellor
    names: ["bob", "carol", "dave"],
    overrides: { lastSuccessfulPresidentId: "dave", lastSuccessfulChancellorId: "eve" },
    move: (chancellorId) => ({ type: "nominate", chancellorId }),
  },
  {
    title: "an investigation",
    code: "700122",
    subStatus: "presidentialPower_investigateLoyalty",
    asks: "Investigate a player's loyalty",
    tellsOthers: "The President is investigating",
    confirm: "Investigate",
    names: ["bob", "carol", "dave", "eve"],
    move: usePower,
  },
  {
    title: "an execution",
    code: "700123",
    subStatus: "presidentialPower_execution",
    asks: "Execute a player",
    tellsOthers: "The President is executing",
    confirm: "Execute",
    names: ["bob", "carol", "dave", "eve"],
    move: usePower,
  },
  {
    title: "a special election",
    code: "700124",
    subStatus: "presidentialPower_callSpecialElection",
    asks: "Choose the next President",
    tellsOthers: "The President is choosing",
    confirm: "Designate",
    names: ["bob", "carol", "dave", "eve"],
    move: usePower,
  },
]

let alice: Page

test.beforeAll(async ({ browser }) => {
  alice = await (await browser.newContext()).newPage()
  await signIn(alice, ALICE)
})

test.beforeEach(async () => {
  await resetApi()
})

/** The players that behave as buttons, in the whole page. The other buttons aren't divs. */
const pickable: () => Locator = () => alice.locator('div[role="button"], div[tabindex]')

/** The window over the board that shows `text`: the one before it may still be fading out. */
const pickingWindow: (text: string) => Locator = (text) =>
  alice.locator(".z-max").filter({ hasText: text })

/** The button of the window that sends the pick. It holds its text twice. */
const sendButton: (choosing: Locator, confirm: string) => Locator = (choosing, confirm) =>
  choosing.getByRole("button", { name: new RegExp(`^${confirm}( ${confirm})?$`) })

for (const { title, code, subStatus, asks, tellsOthers, confirm, ...picking } of WINDOWS) {
  test(`${title}: the President picks from the keyboard, among the players who can be picked`, async () => {
    await db(
      "PUT",
      `ongoingGames/${code}`,
      gameInProgress({
        status: subStatus.split("_")[0],
        subStatus,
        currentSession: { presidentId: ALICE.uid },
        policies: BOARD,
        ...picking.overrides,
      }),
    )
    await enterGame(alice, code, "/gameplay")
    const choosing: Locator = pickingWindow(asks)
    await choosing.waitFor()

    // Neither the President's own picture, nor the player list next to the board
    await expect(pickable()).toHaveText(picking.names)

    const names: Locator = choosing.locator('div[role="button"]')
    const send: Locator = sendButton(choosing, confirm)
    await expect(send).toBeDisabled()

    // Tab goes from one player to the next, and both keys of a button work
    await names.first().focus()
    await expect(names.first()).toBeFocused()
    await alice.keyboard.press("Tab")
    await expect(names.nth(1)).toBeFocused()
    await alice.keyboard.press("Space")
    await expect(names.nth(1).locator(".shadow-player-frame")).toHaveCount(1)
    await alice.keyboard.press("Shift+Tab")
    await alice.keyboard.press("Enter")
    await expect(names.nth(1).locator(".shadow-player-frame")).toHaveCount(0)
    await expect(names.first().locator(".shadow-player-frame")).toHaveCount(1)

    await expect(send).toBeEnabled()
    await send.press("Enter")
    await until(async () => (await actionCalls()).length === 1, "the pick to be sent")
    expect((await actionCalls())[0].body.action).toEqual(picking.move(BOB.uid))
  })

  test(`${title}: the President picks with a click, and can change their mind`, async () => {
    await db(
      "PUT",
      `ongoingGames/${code}`,
      gameInProgress({
        status: subStatus.split("_")[0],
        subStatus,
        currentSession: { presidentId: ALICE.uid },
        policies: BOARD,
        ...picking.overrides,
      }),
    )
    await enterGame(alice, code, "/gameplay")
    const choosing: Locator = pickingWindow(asks)
    const bob: Locator = choosing.getByRole("button", { name: "bob" })
    const carol: Locator = choosing.getByRole("button", { name: "carol" })
    const send: Locator = sendButton(choosing, confirm)

    await bob.click()
    await expect(bob.locator(".shadow-player-frame")).toHaveCount(1)
    await carol.click()
    await expect(bob.locator(".shadow-player-frame")).toHaveCount(0)
    await expect(carol.locator(".shadow-player-frame")).toHaveCount(1)

    await send.click()
    await until(async () => (await actionCalls()).length === 1, "the pick to be sent")
    expect((await actionCalls())[0].body.action).toEqual(picking.move("carol"))
  })

  test(`${title}: for the other players, nobody is a button`, async () => {
    await db(
      "PUT",
      `ongoingGames/${code}`,
      gameInProgress({
        status: subStatus.split("_")[0],
        subStatus,
        currentSession: { presidentId: BOB.uid },
        policies: BOARD,
      }),
    )
    await enterGame(alice, code, "/gameplay")
    // They do see the players
    await expect(pickingWindow(tellsOthers).getByText("carol", { exact: true })).toBeVisible()
    await expect(pickable()).toHaveCount(0)
  })
}

test("once a player was executed, nobody can be picked any more", async () => {
  const code: string = "700125"
  const game: any = gameInProgress({
    status: "presidentialPower",
    subStatus: "presidentialPower_execution",
    currentSession: { presidentId: ALICE.uid },
    policies: BOARD,
  })
  await db("PUT", `ongoingGames/${code}`, game)
  await enterGame(alice, code, "/gameplay")
  await expect(pickable()).toHaveCount(4)

  await db("PATCH", `ongoingGames/${code}`, {
    presidentialPower: "done",
    pendingTransition: { at: Date.now() + 60_000, kind: "nextElection" },
    players: game.players.map((player: any) =>
      player.id === "eve" ? { ...player, isExecuted: true } : player,
    ),
    currentSession: { presidentId: ALICE.uid, executedPlayerId: "eve" },
  })
  await expect(pickingWindow("eve was executed")).toBeVisible()
  await expect(pickable()).toHaveCount(0)
})

test("on an iPhone in Safari, a President of 8 players can reach every player and the button", async ({
  browser,
}) => {
  const code: string = "700129"
  const { players, ...game } = gameInProgress() as { players: object[] }
  const others: object[] = ["frank", "grace", "heidi"].map((name) => ({
    id: name,
    name,
    role: "liberal",
    assetReference: "liberal_4",
  }))
  await db("PUT", `ongoingGames/${code}`, {
    ...game,
    players: [...players, ...others],
    gameType: "sevenEight",
    currentSession: { presidentId: ALICE.uid },
  })
  const page: Page = await (
    await browser.newContext({ viewport: { width: 390, height: 661 } })
  ).newPage()
  await signIn(page, ALICE)
  await enterGame(page, code, "/waitingRoom")

  // Scrolled with the wheel: a click would also scroll places that players can't
  const confirm: Locator = page.getByRole("button", { name: "Nominate" })
  await confirm.waitFor()
  await page.mouse.move(195, 330)
  await page.mouse.wheel(0, 5000)
  await expect(confirm).toBeInViewport({ ratio: 1 })
  await page.mouse.wheel(0, -5000)
  await expect(page.getByText("Choose your Chancellor")).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole("button", { name: "bob" })).toBeInViewport({ ratio: 1 })
  await page.context().close()
})
