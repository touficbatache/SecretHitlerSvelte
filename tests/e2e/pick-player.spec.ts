import { expect, type Locator, type Page, test } from "@playwright/test"

import {
  actionCalls,
  ALICE,
  BOB,
  db,
  enterGame,
  gameInProgress,
  isNewLook,
  pickingPlace,
  playerToPick,
  playfulButton,
  resetApi,
  signIn,
  until,
} from "./helpers"

/*
 * The four windows where the President picks a player. The players in them are pictures that
 * behave as buttons, so they must work with a click and from the keyboard. Nobody else on the page is
 * a button. In the new look, a bar takes the place of the window, and the players are radio buttons.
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

/** The players that can be picked, in the whole page. In today's look, the other buttons aren't divs. */
const pickable: () => Locator = () =>
  isNewLook
    ? alice.getByRole("radio", { disabled: false })
    : alice.locator('div[role="button"], div[tabindex]')

async function expectPicked(player: Locator, isPicked: boolean): Promise<void> {
  if (isNewLook) await expect(player).toBeChecked({ checked: isPicked })
  else await expect(player.locator(".shadow-player-frame")).toHaveCount(isPicked ? 1 : 0)
}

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
    const choosing: Locator = pickingPlace(alice, asks)
    await choosing.waitFor()

    // Neither the President's own picture, nor the player list next to the board
    await expect(pickable()).toHaveText(picking.names)

    const names: Locator = pickable()
    const send: Locator = playfulButton(choosing, confirm)
    await expect(send).toBeDisabled()

    await names.first().focus()
    await expect(names.first()).toBeFocused()
    if (isNewLook) {
      // The arrows go from one radio button to the next, and pick it
      await alice.keyboard.press("ArrowRight")
      await expect(names.nth(1)).toBeFocused()
      await expectPicked(names.nth(1), true)
      await alice.keyboard.press("ArrowLeft")
    } else {
      // Tab goes from one player to the next, and both keys of a button work
      await alice.keyboard.press("Tab")
      await expect(names.nth(1)).toBeFocused()
      await alice.keyboard.press("Space")
      await expectPicked(names.nth(1), true)
      await alice.keyboard.press("Shift+Tab")
      await alice.keyboard.press("Enter")
    }
    await expectPicked(names.nth(1), false)
    await expectPicked(names.first(), true)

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
    const choosing: Locator = pickingPlace(alice, asks)
    const bob: Locator = playerToPick(choosing, "bob")
    const carol: Locator = playerToPick(choosing, "carol")
    const send: Locator = playfulButton(choosing, confirm)

    await bob.click()
    await expectPicked(bob, true)
    await carol.click()
    await expectPicked(bob, false)
    await expectPicked(carol, true)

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
    const told: Locator = pickingPlace(alice, tellsOthers)
    await expect(told.getByText("carol", { exact: true })).toBeVisible()
    await expect(pickable()).toHaveCount(0)
  })
}

test("the new look shows who can't be picked, says why, and doesn't pick them", async () => {
test("on a phone, the size of each team stays in sight while somebody plays", async () => {
  test.skip(!isNewLook, "Today's look has it in Game info")
  const code: string = "700139"
  await alice.setViewportSize({ width: 320, height: 568 })
  for (const subStatus of [
    "election_presidentChoosingChancellor",
    "legislativeSession_presidentDiscardingPolicy",
    "presidentialPower_policyPeek",
  ]) {
    const game: Record<string, unknown> = {
      status: subStatus.split("_")[0],
      subStatus,
      currentSession: { presidentId: BOB.uid, chancellorId: "carol" },
      policies: BOARD,
    }
    await db("PUT", `ongoingGames/${code}`, gameInProgress(game))
    await enterGame(alice, code, "/gameplay")
    await expect(alice.getByText("3 liberals", { exact: true })).toBeInViewport({ ratio: 1 })
    await expect(alice.getByText("2 fascists", { exact: true })).toBeInViewport({ ratio: 1 })
  }
  await alice.setViewportSize({ width: 1280, height: 720 })
})

  test.skip(!isNewLook, "today's window leaves them out")
  const code: string = "700126"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      currentSession: { presidentId: ALICE.uid },
      lastSuccessfulPresidentId: "dave",
      lastSuccessfulChancellorId: "eve",
    }),
  )
  await enterGame(alice, code, "/gameplay")
  const choosing: Locator = pickingPlace(alice, "Choose your Chancellor")
  const eve: Locator = playerToPick(choosing, "eve, last term")
  await expect(eve).toBeDisabled()
  // Playwright wouldn't click it by itself, but a player can
  await eve.click({ force: true })
  await expectPicked(eve, false)
  await expect(playfulButton(choosing, "Nominate")).toBeDisabled()
})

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
  await expect(alice.getByText("eve was executed")).toBeVisible()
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
    await browser.newContext({ viewport: { width: 390, height: 645 } })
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
  const choosing: Locator = pickingPlace(page, "Choose your Chancellor")
  await expect(playerToPick(choosing, "bob")).toBeInViewport({ ratio: 1 })
  await page.context().close()
})
