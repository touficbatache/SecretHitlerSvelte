import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import { NEXT_GAME_CODE } from "./fake-api"
import {
  endScreen,
  actionCalls,
  ALICE,
  apiCalls,
  ballotsIn,
  ballotToPick,
  board,
  BOB,
  db,
  enterGame,
  executedPlayers,
  expectReconnecting,
  failApi,
  FAKE_API_PORT,
  gameInfo,
  gameInProgress,
  isConnected,
  INVESTIGATE,
  isNewLook,
  openMenu,
  pickingPlace,
  playfulButton,
  pinBoxes,
  playerToPick,
  problem,
  rawDb,
  reconnectBanner,
  recordValues,
  resetApi,
  setGamesForSelf,
  shownBallots,
  signIn,
  sleep,
  streamerMode,
  type TestUser,
  until,
  writeViews,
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

test("presence stays connected from the waiting room, through the intro, to the gameplay", async () => {
  const code: string = "700001"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({ status: "waiting", subStatus: null, currentSession: null, startedAt: null }),
  )
  await enterGame(alice, code, "/waitingRoom")
  await until(async () => (await isConnected(code, ALICE.uid)) === true, "alice connected")

  const recording: { values: unknown[]; stop: () => void } = recordValues(
    `ongoingGames/${code}/connected/${ALICE.uid}`,
  )
  await db("PATCH", `ongoingGames/${code}`, { status: "settingUp", startedAt: Date.now() })
  await alice.waitForURL("**/intro")
  await sleep(1500)
  expect(await isConnected(code, ALICE.uid)).toBe(true)

  await db("PATCH", `ongoingGames/${code}`, {
    status: "election",
    subStatus: "election_presidentChoosingChancellor",
    currentSession: { presidentId: "carol" },
  })
  await alice.waitForURL("**/gameplay")
  await sleep(2000)
  recording.stop()

  expect(recording.values).not.toContain(false)
  expect(await isConnected(code, ALICE.uid)).toBe(true)
})

test("the game says that an offline President is reconnecting after 5 seconds", async () => {
  const code: string = "700002"
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  await Promise.all([enterGame(alice, code, "/gameplay"), enterGame(bob, code, "/gameplay")])
  await until(
    async () =>
      (await isConnected(code, ALICE.uid)) === true && (await isConnected(code, BOB.uid)) === true,
    "both players connected",
  )
  // Both pages show the game, so the 5 seconds below start from a page that is up and running
  await alice.getByText("The President is choosing their Chancellor").waitFor()
  await bob.getByText("The President is choosing their Chancellor").waitFor()
  await sleep(1000)

  await db("PUT", `ongoingGames/${code}/connected/carol`, false)
  await sleep(3000)
  await expect(reconnectBanner(alice)).toHaveCount(0)
  await expectReconnecting(alice, "carol")
  await expectReconnecting(bob, "carol")

  await db("PUT", `ongoingGames/${code}/connected/carol`, true)
  await expect(reconnectBanner(alice)).toHaveCount(0, { timeout: 3000 })
  await expect(reconnectBanner(bob)).toHaveCount(0, { timeout: 3000 })
})

test("a drop shorter than 5 seconds shows nothing", async () => {
  const code: string = "700002"
  await db("PUT", `ongoingGames/${code}/connected/carol`, false)
  await sleep(2000)
  await db("PUT", `ongoingGames/${code}/connected/carol`, true)
  await sleep(5000)
  await expect(reconnectBanner(bob)).toHaveCount(0)
})

test("a vote only waits for the offline players who haven't voted", async () => {
  const code: string = "700002"
  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "election_voting",
    currentSession: {
      presidentId: "carol",
      chancellorId: "dave",
      // The new look has one line of text: it tells a player to vote before saying who is offline
      votes: { carol: true, ...(isNewLook ? { [BOB.uid]: true } : {}) },
    },
    connected: { [ALICE.uid]: true, [BOB.uid]: true, carol: false, dave: false, eve: true },
  })
  await expectReconnecting(bob, "dave")
})

test("'Leave for now' makes the others wait, and rejoining ends the wait", async () => {
  const code: string = "700002"
  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "election_presidentChoosingChancellor",
    currentSession: { presidentId: ALICE.uid },
  })
  await db("PATCH", `ongoingGames/${code}/connected`, { carol: true, dave: true })
  await alice.getByText("Choose your Chancellor").waitFor()

  await alice.locator('button[title="Leave for now"]').first().click()
  await alice.getByText("The game will wait for you. Rejoin from Game history.").waitFor()
  await alice.locator("button", { hasText: "Leave for now" }).click()
  await until(async () => (await isConnected(code, ALICE.uid)) === false, "alice offline")
  await expectReconnecting(bob, "alice")

  await enterGame(alice, code, "/gameplay")
  await until(async () => (await isConnected(code, ALICE.uid)) === true, "alice back")
  await expect(reconnectBanner(bob)).toHaveCount(0, { timeout: 3000 })
})

test("an executed player is told so once, and can go on watching or leave", async () => {
  test.skip(!isNewLook, "only the new look has a screen for it")
  const code: string = "700003"
  const game: any = gameInProgress({ currentSession: { presidentId: "carol" } })
  await db("PUT", `ongoingGames/${code}`, game)
  await enterGame(alice, code, "/gameplay")
  await enterGame(bob, code, "/gameplay")
  await alice.getByText("The President is choosing their Chancellor").waitFor()

  const news: (page: Page) => Locator = (page) =>
    page.getByRole("heading", { name: "You were executed" })
  await expect(news(alice)).toHaveCount(0)
  await db("PATCH", `ongoingGames/${code}/players/0`, { isExecuted: true })
  await expect(news(alice)).toBeVisible()
  await alice
    .getByText("Other players still don't know if you're a liberal or a fascist.")
    .waitFor()
  await expect(news(bob)).toHaveCount(0)

  // Until it is closed, a reload shows it again. Leaving asks first, as everywhere
  await alice.reload()
  await expect(news(alice)).toBeVisible()
  await alice.getByRole("button", { name: "Leave", exact: true }).click()
  await alice.getByText("The game will wait for you. Rejoin from Game history.").waitFor()
  await alice.keyboard.press("Escape")

  await alice.getByRole("button", { name: "Keep watching" }).click()
  await expect(news(alice)).toHaveCount(0)
  await alice.reload()
  await alice.getByText("The President is choosing their Chancellor").waitFor()
  await sleep(500)
  await expect(news(alice)).toHaveCount(0)
})

test("minimizing lasts one phase, shows whose turn it is, and never hides the end screen", async () => {
  test.skip(isNewLook, "during a game, the new look has nothing to minimize")
  const code: string = "700003"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({ currentSession: { presidentId: ALICE.uid } }),
  )
  await enterGame(alice, code, "/gameplay")
  await alice.getByText("Choose your Chancellor").waitFor()
  await alice.getByRole("button", { name: "Minimize" }).click()
  await alice.getByRole("button", { name: "Your turn: choose your Chancellor" }).waitFor()

  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "election_voting",
    currentSession: { presidentId: ALICE.uid, chancellorId: BOB.uid },
  })
  // The vote window opens by itself: minimizing only lasted for the previous phase
  await alice.getByRole("button", { name: "Minimize" }).click()
  await alice.getByRole("button", { name: "Your turn: cast your vote" }).waitFor()

  await db("PATCH", `ongoingGames/${code}/currentSession/votes`, { [ALICE.uid]: true })
  await alice.getByRole("button", { name: "A vote is taking place" }).waitFor()

  await db("PATCH", `ongoingGames/${code}`, { status: "gameEnded", subStatus: "gameEnded_liberal" })
  await expect(endScreen(alice)).toBeVisible({ timeout: 5000 })
})

test("an executed player who minimized still sees the end screen", async () => {
  const code: string = "700005"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      status: "presidentialPower",
      subStatus: "presidentialPower_execution",
      currentSession: { presidentId: "carol", chancellorId: "eve" },
    }),
  )
  await enterGame(alice, code, "/gameplay")
  // The new look shows it next to the board, not over it
  if (isNewLook) await pickingPlace(alice, "The President is executing a player").waitFor()
  else {
    await alice.getByRole("button", { name: "Minimize" }).click()
    await alice.getByRole("button", { name: "The President is executing a player" }).waitFor()
  }

  await db("PATCH", `ongoingGames/${code}/players/0`, { isExecuted: true })
  await db("PATCH", `ongoingGames/${code}`, { status: "gameEnded", subStatus: "gameEnded_fascist" })
  await expect(endScreen(alice)).toBeVisible({ timeout: 5000 })
})

test("the policy that ends the game opens the end screen, and shows on the board", async () => {
  const code: string = "700051"
  // Three governments failed in a row: the last vote's result is on screen
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      subStatus: "election_votingEnded",
      electionTracker: 3,
      pendingTransition: { at: Date.now() + 60_000, kind: "frustratedPopulace" },
      currentSession: {
        presidentId: "carol",
        chancellorId: "dave",
        hasSucceeded: false,
        votes: { [ALICE.uid]: false, [BOB.uid]: false, carol: true, dave: true, eve: false },
      },
      policies: { drawPile: "fascist,liberal,liberal", board: { liberal: 2, fascist: 5 } },
    }),
  )
  await Promise.all([enterGame(alice, code, "/gameplay"), enterGame(bob, code, "/gameplay")])
  await alice.getByText("The Government has failed").waitFor()
  await bob.getByText("The Government has failed").waitFor()

  // The frustrated populace enacts the 6th fascist policy: the server writes the card and the
  // end of the game together
  await db("PATCH", `ongoingGames/${code}`, {
    status: "gameEnded",
    subStatus: "gameEnded_fascist",
    electionTracker: 0,
    currentSession: null,
    pendingTransition: null,
    policies: { drawPile: "liberal,liberal", board: { liberal: 2, fascist: 6 } },
  })
  for (const page of [alice, bob]) {
    // The new look turns the card over in front of everybody first
    await expect(endScreen(page)).toBeVisible({ timeout: isNewLook ? 10_000 : 2000 })
    await expect(page.getByText("Six fascist policies were enacted")).toBeVisible()
    await expect(board(page)).toHaveText(
      "Liberal policies 2 of 5, fascist policies 6 of 6, failed governments 0 of 3",
    )
    // The end screen already says it
    await expect(moment(page)).toHaveCount(0)
  }

  // The board, with the last policy on it, is one tap away, and so is the result
  await alice.getByRole("button", { name: "See the board" }).click()
  await expect(endScreen(alice)).toHaveCount(0)
  await alice
    .getByRole("button", { name: isNewLook ? "See the result" : "The game is over" })
    .click()
  await expect(endScreen(alice)).toBeVisible()

  // The same for a player who opens the game once it's over
  await alice.reload()
  await expect(endScreen(alice)).toBeVisible({ timeout: 4000 })
})

/** The banner that says what just happened in the game. */
const moment: (page: Page) => Locator = (page) =>
  // The rule on the loading screen can have the same word
  page.locator('[role="status"]:not(.loading-screen)').filter({ hasText: "enacted" })

/** Alice and Bob open a game, and have it on screen before the next move. */
async function bothEnter(code: string, game: Record<string, unknown>): Promise<void> {
  await db("PUT", `ongoingGames/${code}`, game)
  await Promise.all([enterGame(alice, code, "/gameplay"), enterGame(bob, code, "/gameplay")])
  for (const page of [alice, bob]) {
    await expect(board(page)).toHaveAttribute("data-phase", String(game.subStatus), {
      timeout: 20_000,
    })
  }
}

/**
 * Keeps the text of each banner that appears from now on. The one over a window goes after 3
 * seconds, which a slow machine could miss by looking at the page.
 */
async function recordMoments(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const texts: string[] = ((window as any).moments = [])
    new MutationObserver((changes) => {
      for (const node of changes.flatMap((change) => [...change.addedNodes])) {
        if (!(node instanceof HTMLElement) || node.getAttribute("role") !== "status") continue
        const text: string = node.innerText.trim()
        if (text.includes("enacted")) texts.push(text)
      }
    }).observe(document, { subtree: true, childList: true })
  })
  return () => page.evaluate(() => (window as any).moments)
}

const inAMinute: () => number = () => Date.now() + 60_000

test("after 3 failed governments, both screens say which policy was enacted, over the next nomination", async () => {
  const code: string = "700053"
  await bothEnter(
    code,
    gameInProgress({
      subStatus: "election_votingEnded",
      electionTracker: 3,
      pendingTransition: { at: inAMinute(), kind: "frustratedPopulace" },
      currentSession: { presidentId: "carol", chancellorId: "dave", hasSucceeded: false },
      policies: { drawPile: "fascist,liberal,liberal", board: { liberal: 2, fascist: 1 } },
    }),
  )
  const recorded: (() => Promise<string[]>)[] = await Promise.all([alice, bob].map(recordMoments))

  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "election_presidentChoosingChancellor",
    electionTracker: 0,
    pendingTransition: null,
    currentSession: { presidentId: ALICE.uid },
    policies: { drawPile: "liberal,liberal,liberal", board: { liberal: 2, fascist: 2 } },
  })
  // The President doesn't have to wait for the banner to go
  await choice("bob").click()
  await expect(alice.getByRole("button", { name: /^Nominate( Nominate)?$/ })).toBeEnabled()

  for (const page of [alice, bob]) {
    await expect(board(page)).toHaveText(
      "Liberal policies 2 of 5, fascist policies 2 of 6, failed governments 0 of 3",
    )
  }
  // Someone's connection changing isn't news: the banner goes, and doesn't come back
  await db("PUT", `ongoingGames/${code}/connected/carol`, false)
  for (const page of [alice, bob]) await expect(moment(page)).toHaveCount(0, { timeout: 10_000 })
  await db("PUT", `ongoingGames/${code}/connected/carol`, true)
  await sleep(500)
  // The new look only says it to a screen reader: everybody else saw the card
  for (const moments of recorded) {
    expect(await moments()).toEqual(["After 3 failed governments, a fascist policy was enacted"])
  }
})

test("a policy that gives a power shows over the power's window, and not after a reload", async () => {
  const code: string = "700054"
  await bothEnter(
    code,
    gameInProgress({
      status: "legislativeSession",
      subStatus: "legislativeSession_chancellorDiscardingPolicy",
      currentSession: { presidentId: "carol", chancellorId: "dave", hasSucceeded: true },
      policies: { drawPile: "fascist,liberal,liberal", board: { liberal: 1, fascist: 3 } },
    }),
  )
  const recorded: (() => Promise<string[]>)[] = await Promise.all([alice, bob].map(recordMoments))
  await db("PATCH", `ongoingGames/${code}`, {
    status: "presidentialPower",
    subStatus: "presidentialPower_execution",
    currentSession: {
      presidentId: "carol",
      chancellorId: "dave",
      hasSucceeded: true,
      enactedPolicy: "fascist",
    },
    policies: { drawPile: "fascist,liberal,liberal", board: { liberal: 1, fascist: 4 } },
  })
  for (const page of [alice, bob]) {
    await expect(page.getByText(/The President is executing/)).toBeVisible()
  }
  for (const moments of recorded) {
    await expect.poll(moments).toEqual(["A fascist policy was enacted"])
  }

  await alice.reload()
  await expect(board(alice)).toHaveAttribute("data-phase", "presidentialPower_execution")
  await sleep(500)
  await expect(moment(alice)).toHaveCount(0)
})

test("both screens name the player who was executed, for as long as the pause lasts", async () => {
  // The game of the test before
  const code: string = "700054"
  const game: any = await db("GET", `ongoingGames/${code}`)
  await db("PATCH", `ongoingGames/${code}`, {
    presidentialPower: "done",
    pendingTransition: { at: inAMinute(), kind: "nextElection" },
    players: game.players.map((player: any) =>
      player.id === "eve" ? { ...player, isExecuted: true } : player,
    ),
    currentSession: { ...game.currentSession, executedPlayerId: "eve" },
  })
  for (const page of [alice, bob]) {
    await expect(page.getByText("eve was executed")).toBeVisible()
    // Still in the window, dimmed. In the new look, there is no window: a label in the players' list
    const executed: Locator = isNewLook ? executedPlayers(page) : page.locator(".z-max .opacity-30")
    await expect(executed).toHaveCount(1)
    await expect(executed).toHaveText(/eve/)
  }
  if (isNewLook) return
  await alice.getByRole("button", { name: "Minimize" }).click()
  await expect(alice.getByRole("button", { name: "eve was executed" })).toBeVisible()
})

test("a policy without a power, and an accepted veto, each say so during the pause", async () => {
  const code: string = "700055"
  const session: Record<string, unknown> = {
    presidentId: "carol",
    chancellorId: "dave",
    hasSucceeded: true,
  }
  const policies: (liberal: number) => unknown = (liberal) => ({
    drawPile: "fascist,liberal,liberal",
    board: { liberal, fascist: 5 },
  })
  const discarding: Record<string, unknown> = {
    status: "legislativeSession",
    subStatus: "legislativeSession_chancellorDiscardingPolicy",
    currentSession: session,
    policies: policies(1),
  }
  await bothEnter(code, gameInProgress(discarding))

  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "legislativeSession_sessionEndedWithPolicyEnactment",
    pendingTransition: { at: Date.now() + 8000, kind: "nextElection" },
    currentSession: { ...session, enactedPolicy: "liberal" },
    policies: policies(2),
  })
  // Once, with the countdown to the next election in its last seconds
  for (const page of [alice, bob]) {
    await expect(moment(page)).toHaveText(/^\s*A liberal policy was enacted/)
    // The new look has it next to what happens now, for every pause
    const place: Locator | Page = isNewLook ? page : moment(page)
    await expect(place.getByRole("timer")).toHaveText(/[123]/, { timeout: 15_000 })
  }

  // The next election, and then a government that asks for a veto
  await db("PATCH", `ongoingGames/${code}`, {
    status: "election",
    subStatus: "election_presidentChoosingChancellor",
    pendingTransition: null,
    currentSession: { presidentId: "carol" },
  })
  for (const page of [alice, bob]) await expect(moment(page)).toHaveCount(0)
  await db("PATCH", `ongoingGames/${code}`, {
    ...discarding,
    subStatus: "legislativeSession_chancellorSeekingVeto",
    policies: policies(2),
  })
  await alice
    .getByText(isNewLook ? "The Chancellor asks for a veto." : "The Chancellor is seeking a Veto")
    .waitFor()
  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "legislativeSession_sessionEndedWithVeto",
    electionTracker: 1,
    pendingTransition: { at: inAMinute(), kind: "nextElection" },
    currentSession: { ...session, isVetoRefused: false },
  })
  for (const page of [alice, bob]) {
    await expect(moment(page)).toHaveText("The President accepted the veto, no policy was enacted")
    await expect(board(page)).toHaveText(/failed governments 1 of 3$/)
  }
  // It lasts as long as the pause, so a player who comes back sees it too
  await alice.reload()
  await expect(moment(alice)).toBeVisible()
})

test("the policy pictures load with the board, and one that fails doesn't stop the game when its card comes", async () => {
  const code: string = "700062"
  const requested: Set<string> = new Set()
  // The new look only asks for a card's picture when the card comes
  const pictures: string = isNewLook ? "**/boards/card-*.svg*" : "**/policy_*.png"
  await alice.route(pictures, (route) => {
    requested.add(new URL(route.request().url()).pathname)
    return route.abort()
  })
  await bothEnter(
    code,
    gameInProgress({
      subStatus: "election_votingEnded",
      electionTracker: 3,
      pendingTransition: { at: inAMinute(), kind: "frustratedPopulace" },
      currentSession: { presidentId: "carol", chancellorId: "dave", hasSucceeded: false },
    }),
  )
  // Nothing shows a policy yet
  if (!isNewLook) {
    await expect
      .poll(() => [...requested], { timeout: 15_000 })
      .toEqual(expect.arrayContaining(["/policy_fascist.png", "/policy_liberal.png"]))
    await alice.unroute(pictures)
  }
  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "election_presidentChoosingChancellor",
    electionTracker: 0,
    pendingTransition: null,
    currentSession: { presidentId: ALICE.uid },
    policies: { drawPile: "liberal,liberal,liberal", board: { liberal: 0, fascist: 1 } },
  })
  // The page still works after the update that brought the card
  await choice("bob").click()
  await expect(alice.getByRole("button", { name: /^Nominate( Nominate)?$/ })).toBeEnabled()
  await expect(board(alice)).toHaveText(
    "Liberal policies 0 of 5, fascist policies 1 of 6, failed governments 0 of 3",
  )
  if (isNewLook) await alice.unroute(pictures)
})

test("an ending without a new policy opens the end screen at once", async () => {
  const code: string = "700052"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      subStatus: "election_voting",
      currentSession: { presidentId: "carol", chancellorId: "dave", votes: { carol: true } },
      policies: { drawPile: "liberal,liberal,fascist", board: { liberal: 1, fascist: 3 } },
    }),
  )
  await enterGame(alice, code, "/gameplay")
  await alice.getByText("Vote", { exact: true }).first().waitFor()

  // Measured in the page, between the news and the window, so that a slow computer doesn't count
  await alice.evaluate((isNewLook) => {
    const seen: { news?: number; window?: number } = {}
    const look: () => void = () => {
      if (document.querySelector('[data-phase="gameEnded_fascist"]')) seen.news ??= Date.now()
      const isOver: boolean = isNewLook
        ? document.querySelector("h1.banner") !== null
        : document.body.textContent?.includes("won the game") === true
      if (isOver) seen.window ??= Date.now()
    }
    new MutationObserver(look).observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
    })
    ;(window as any).endSeen = seen
  }, isNewLook)

  // The last vote elects Hitler as Chancellor: the game ends, the board doesn't change
  await db("PATCH", `ongoingGames/${code}`, {
    status: "gameEnded",
    subStatus: "gameEnded_fascist",
    currentSession: null,
  })
  await expect(endScreen(alice)).toBeVisible()
  const { news, window: end } = await alice.evaluate(() => (window as any).endSeen)
  // After a new policy, it waits 3 seconds
  expect(end - news).toBeLessThan(2000)
  // No card is missing from the board: the window says why the game ended
  await expect(alice.getByText("Hitler was elected Chancellor")).toBeVisible()
})

/**
 * A button of the end screen, by its label, which PlayfulButton writes twice. The board behind it
 * has its own "Leave", an icon with a title.
 */
const endButton: (page: Page, label: string) => Locator = (page, label) =>
  page
    .getByRole("button", { name: new RegExp(`^${label}( ${label})?$`) })
    .and(page.locator("button:not([title])"))

const finishedGame: () => Record<string, unknown> = () =>
  gameInProgress({
    status: "gameEnded",
    subStatus: "gameEnded_liberal",
    currentSession: null,
    policies: { drawPile: "liberal,fascist", board: { liberal: 5, fascist: 2 } },
  })

/** The codes that `user` sent to an endpoint since the last reset. */
async function codesSentTo(endpoint: string, user: TestUser): Promise<string[]> {
  return (await apiCalls())
    .filter((call) => call.endpoint === endpoint && call.uid === user.uid)
    .map((call) => call.body.code)
}

test("alice plays again, then bob joins her in the next lobby", async () => {
  const code: string = "700061"
  await bothEnter(code, finishedGame())
  for (const page of [alice, bob]) await expect(endButton(page, "Play again")).toBeVisible()

  // Alice's request creates the lobby, so she is already in it when the app joins it
  const lobby: Record<string, unknown> = gameInProgress({
    status: "waiting",
    subStatus: null,
    currentSession: null,
    startedAt: null,
    players: [{ id: ALICE.uid, name: "alice" }],
    connected: { [ALICE.uid]: false },
  })
  await db("PUT", `ongoingGames/${NEXT_GAME_CODE}`, lobby)
  await failApi("joinGame", 409, "ALREADY_IN_GAME", { times: 1 })
  await endButton(alice, "Play again").click()
  await alice.waitForURL("**/waitingRoom")
  await until(async () => (await isConnected(NEXT_GAME_CODE, ALICE.uid)) === true, "alice there")
  expect(await codesSentTo("playAgain", ALICE)).toEqual([code])
  expect(await codesSentTo("joinGame", ALICE)).toEqual([NEXT_GAME_CODE])

  // There is a next game now, but nothing moves bob until he asks
  await db("PATCH", `ongoingGames/${code}`, { nextGameCode: NEXT_GAME_CODE })
  await bob.waitForTimeout(500)
  await expect(endButton(bob, "Play again")).toBeVisible()
  await expect(endScreen(bob)).toBeVisible()
  expect(new URL(bob.url()).pathname).toBe("/gameplay")
  expect(await codesSentTo("playAgain", BOB)).toEqual([])

  // The API puts bob in the lobby when he joins it, with the entry that lets him say he's there
  await db("PATCH", `ongoingGames/${NEXT_GAME_CODE}`, {
    [`connected/${BOB.uid}`]: false,
    players: [
      { id: ALICE.uid, name: "alice" },
      { id: BOB.uid, name: "bob" },
    ],
  })
  await endButton(bob, "Play again").click()
  await bob.waitForURL("**/waitingRoom")
  await until(async () => (await isConnected(NEXT_GAME_CODE, BOB.uid)) === true, "bob there")
  // The server is asked even though the code is known: that lobby may have been closed
  expect(await codesSentTo("playAgain", BOB)).toEqual([code])
  expect(await codesSentTo("joinGame", BOB)).toEqual([NEXT_GAME_CODE])
})

test("once the game is over, the board's exit leaves without a question", async () => {
  const code: string = "700064"
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  await enterGame(alice, code, "/gameplay")
  await alice.locator('button[title="Leave for now"]').locator("visible=true").click()
  const question: Locator = alice.getByText("The game will wait for you.")
  await expect(question).toBeVisible()

  // The game ends before she answers
  await db("PUT", `ongoingGames/${code}`, finishedGame())
  await expect(endScreen(alice)).toBeVisible()
  await expect(question).toHaveCount(0)

  await alice.getByRole("button", { name: "See the board" }).click()
  await expect(endScreen(alice)).toHaveCount(0)
  await expect(alice.locator('button[title="Leave for now"]')).toHaveCount(0)
  await alice.locator('button[title="Leave"]').locator("visible=true").click()
  await alice.waitForURL((url) => url.pathname === "/")
  await expect(question).toHaveCount(0)
})

test("playing again when the next game has started opens that game", async () => {
  const code: string = "700062"
  await bothEnter(code, finishedGame())
  await db(
    "PUT",
    `ongoingGames/${NEXT_GAME_CODE}`,
    gameInProgress({ currentSession: { presidentId: ALICE.uid } }),
  )
  await db("PATCH", `ongoingGames/${code}`, { nextGameCode: NEXT_GAME_CODE })
  await failApi("joinGame", 409, "ALREADY_IN_GAME", { times: 1 })
  // She passes by the waiting room, which opens the page again for the new game
  const passedBy: Promise<void> = alice.waitForURL("**/waitingRoom")
  await endButton(alice, "Play again").click()
  await passedBy
  await alice.waitForURL("**/gameplay")
  await expect(endScreen(alice)).toHaveCount(0)

  // So her moves go to the new game
  await alice.getByText("Choose your Chancellor").waitFor()
  await choice("bob").click()
  await endButton(alice, "Nominate").click()
  await until(async () => (await actionCalls()).length > 0, "the nomination")
  expect((await actionCalls())[0].body.code).toBe(NEXT_GAME_CODE)
})

test("a refusal to play again shows on the end screen, and the button works again", async () => {
  const code: string = "700063"
  await bothEnter(code, finishedGame())
  const refusal: Locator = problem(alice)

  // Slow enough to see the buttons wait for the answer
  await failApi("playAgain", 429, "RATE_LIMITED", { times: 1, delayMs: 1500 })
  await endButton(alice, "Play again").click()
  await expect(alice.getByRole("button", { name: "Joining..." })).toBeDisabled()
  await expect(endButton(alice, "Leave")).toBeDisabled()
  await expect(refusal).toHaveText("Couldn't join the next game: Failure requested by the test")
  await expect(endScreen(alice)).toBeVisible()
  await expect(endButton(alice, "Play again")).toBeEnabled()
  await expect(endButton(alice, "Leave")).toBeEnabled()

  // The lobby exists, but it can't be joined
  await failApi("joinGame", 409, "GAME_FULL", { times: 1, delayMs: 1500 })
  await endButton(alice, "Play again").click()
  await expect(refusal).toHaveCount(0)
  await expect(refusal).toHaveText("Couldn't join the next game: Failure requested by the test")
  expect(new URL(alice.url()).pathname).toBe("/gameplay")
  expect(await alice.evaluate(() => localStorage.getItem("gameCode"))).toBe(code)

  // Someone left that lobby: this time there is room
  await db(
    "PUT",
    `ongoingGames/${NEXT_GAME_CODE}`,
    gameInProgress({ status: "waiting", subStatus: null, currentSession: null, startedAt: null }),
  )
  await endButton(alice, "Play again").click()
  await alice.waitForURL("**/waitingRoom")
  expect(await codesSentTo("playAgain", ALICE)).toEqual([code, code, code])
})

test("a policy peek ignores another game's cached cards and asks the server", async () => {
  const code: string = "700004"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      status: "presidentialPower",
      subStatus: "presidentialPower_policyPeek",
      currentSession: { presidentId: ALICE.uid, chancellorId: BOB.uid },
      policies: { drawPile: "liberal,fascist,liberal", board: { liberal: 0, fascist: 3 } },
    }),
  )
  await alice.evaluate(() => {
    sessionStorage.setItem("policyPeek", "fascist,fascist,fascist")
    sessionStorage.setItem("policyPeek:999999:3", "fascist,fascist,fascist")
  })

  await enterGame(alice, code, "/gameplay")
  await until(
    async () =>
      (
        await apiCalls()
      ).some((call) => call.endpoint === "action" && call.body.action?.type === "usePower"),
    "the peek request",
  )
  const peeks: () => Promise<Record<string, string | null>> = () =>
    alice.evaluate(() =>
      Object.fromEntries(
        Object.keys(sessionStorage)
          .filter((key) => key.startsWith("policyPeek"))
          .map((key) => [key, sessionStorage.getItem(key)]),
      ),
    )
  await expect.poll(peeks).toEqual({ [`policyPeek:${code}:3`]: "liberal,fascist,liberal" })
})

/** Alice picks Ja and presses Vote, in a game where carol nominated dave. */
async function voteJa(code: string): Promise<void> {
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      subStatus: "election_voting",
      currentSession: { presidentId: "carol", chancellorId: "dave" },
    }),
  )
  await enterGame(alice, code, "/gameplay")
  await ballotToPick(alice, "ja").click()
  await voteButton().click()
  await until(async () => (await actionCalls()).length > 0, "the vote")
}

// The button's label is drawn twice, so its name reads "Vote Vote"
const voteButton: () => Locator = () => alice.getByRole("button", { name: /^Vote( Vote)?$/ })

/** The message about the player's own move that failed. */
const failedMove: () => Locator = () => problem(alice)
const tryAgain: () => Locator = () =>
  alice.getByRole("button", { name: /^Try again( Try again)?$/ })

/** Requests to an endpoint of the game API, for page.route(). */
const apiEndpoint: (endpoint: string) => (url: URL) => boolean = (endpoint) => (url) =>
  url.port === String(FAKE_API_PORT) && url.pathname.endsWith(`/${endpoint}`)

/** A player to choose, for whatever the President is asked. */
const choice: (name: string) => Locator = (name) =>
  playerToPick(isNewLook ? alice.locator("body") : alice.locator(".z-max"), name)

test("a vote is sent to /action as alice, with an id", async () => {
  await voteJa("700008")
  await sleep(2500)
  const calls: { body: any; uid: string | undefined }[] = await actionCalls()
  expect(calls).toHaveLength(1)
  expect(calls[0].uid).toBe(ALICE.uid)
  expect(calls[0].body).toMatchObject({ code: "700008", action: { type: "vote", ja: true } })
  expect(calls[0].body.actionId).toMatch(/^[0-9a-f-]{36}$/)
  await expect(failedMove()).toHaveCount(0)
})

test("a vote that finds the game busy is retried with the same id, then shown as failed with a way to try again", async () => {
  await failApi("action", 409, "GAME_BUSY")
  await voteJa("700009")

  // While the retries go on, the player is told and can't send the vote twice
  await expect(alice.getByRole("status").filter({ hasText: "Trying again" })).toBeVisible()
  await expect(voteButton()).toBeDisabled()

  // 5 tries, the last one up to 18 seconds after the first
  await expect(failedMove()).toHaveText(/The game is busy\. Your move wasn't played\./, {
    timeout: 25_000,
  })
  const failed: { body: any }[] = await actionCalls()
  expect(failed).toHaveLength(5)
  expect(new Set(failed.map((call) => call.body.actionId)).size).toBe(1)

  // The window is still there with the ballot selected, and the vote can be sent again
  if (isNewLook) await expect(ballotToPick(alice, "ja")).toHaveAttribute("aria-pressed", "true")
  else await expect(ballotToPick(alice, "ja")).toHaveClass(/border-white/)
  await expect(voteButton()).toBeEnabled()

  await resetApi()
  await tryAgain().click()
  await until(async () => (await actionCalls()).length === 1, "the vote, sent again")
  const again: { body: any }[] = await actionCalls()
  expect(again[0].body.action).toEqual({ type: "vote", ja: true })
  // The same move, so the same id: the server can't count it twice
  expect(again[0].body.actionId).toBe(failed[0].body.actionId)
  await expect(failedMove()).toHaveCount(0)
})

test("a vote refused by the rules isn't retried, and says why until the game moves on", async () => {
  const code: string = "700010"
  await failApi("action", 409, "WRONG_PHASE")
  await voteJa(code)
  await expect(failedMove()).toHaveText(/The game has moved on\./)
  await expect(tryAgain()).toHaveCount(0)
  await sleep(2500)
  expect(await actionCalls()).toHaveLength(1)

  // The game shows its next phase: the message was about the previous one
  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "election_votingEnded",
    currentSession: {
      presidentId: "carol",
      chancellorId: "dave",
      votes: { [ALICE.uid]: true, [BOB.uid]: true, carol: true, dave: true, eve: false },
    },
  })
  await expect(failedMove()).toHaveCount(0)
})

test("an expired login is renewed and the move sent again, without the player noticing", async () => {
  await failApi("action", 401, "UNAUTHENTICATED", { times: 1 })
  const renewal: Promise<unknown> = alice.waitForRequest((request) =>
    request.url().includes("securetoken.googleapis.com"),
  )
  await voteJa("700011")
  await renewal
  await until(async () => (await actionCalls()).length === 2, "the vote, sent again")
  await sleep(1000)

  const calls: { body: any; uid: string | undefined }[] = await actionCalls()
  expect(calls).toHaveLength(2)
  expect(calls.map((call) => call.uid)).toEqual([ALICE.uid, ALICE.uid])
  expect(calls[1].body).toEqual(calls[0].body)
  await expect(failedMove()).toHaveCount(0)
})

test("a nomination that fails keeps its window open with the choice selected, and reopens it if minimized", async () => {
  const code: string = "700012"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({ currentSession: { presidentId: ALICE.uid } }),
  )
  await enterGame(alice, code, "/gameplay")
  await alice.getByText("Choose your Chancellor").waitFor()
  const nominate: Locator = alice.getByRole("button", { name: /^Nominate( Nominate)?$/ })

  await failApi("action", 409, "PAUSED", { delayMs: 1500 })
  await choice("bob").click()
  await nominate.click()
  // On its way: it can't be sent twice
  await expect(nominate).toBeDisabled()

  // Refused: the reason shows, over the window, and bob is still selected
  await expect(failedMove()).toHaveText(/The game is paused for a moment\. Try again shortly\./)
  await expect(alice.getByText("Choose your Chancellor")).toBeVisible()
  await expect(nominate).toBeEnabled()
  const first: { body: any }[] = await actionCalls()
  expect(first).toHaveLength(1)
  expect(first[0].body.action).toEqual({ type: "nominate", chancellorId: BOB.uid })

  // Nominated again from the window, then minimized before the answer: the window comes back
  await nominate.click()
  await expect(failedMove()).toHaveCount(0)
  if (!isNewLook) {
    await alice.getByRole("button", { name: "Minimize" }).click()
    await expect(alice.getByText("Choose your Chancellor", { exact: true })).toHaveCount(0)
  }
  await expect(failedMove()).toHaveText(/The game is paused for a moment\. Try again shortly\./)
  await expect(alice.getByText("Choose your Chancellor", { exact: true })).toBeVisible()

  // The server answers again: "Try again" sends the same move, with the same id each time
  await resetApi()
  await tryAgain().click()
  await until(async () => (await actionCalls()).length === 1, "the nomination, sent again")
  expect((await actionCalls())[0].body).toEqual(first[0].body)
  await expect(failedMove()).toHaveCount(0)
})

test("a policy peek that fails can be tried again, and asks with the same id", async () => {
  const code: string = "700013"
  const startedAt: number = Date.now() - 60_000
  await alice.evaluate(() => sessionStorage.clear())
  await failApi("action", 409, "PAUSED")
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      startedAt,
      status: "presidentialPower",
      subStatus: "presidentialPower_policyPeek",
      currentSession: { presidentId: ALICE.uid, chancellorId: BOB.uid },
      policies: { drawPile: "liberal,fascist,liberal", board: { liberal: 0, fascist: 3 } },
    }),
  )
  await enterGame(alice, code, "/gameplay")

  await expect(failedMove()).toHaveText(/The game is paused for a moment\. Try again shortly\./)
  const failed: { body: any }[] = await actionCalls()
  expect(failed).toHaveLength(1)

  await resetApi()
  await tryAgain().click()
  await until(
    async () =>
      (await alice.evaluate((key) => sessionStorage.getItem(key), `policyPeek:${code}:3`)) ===
      "liberal,fascist,liberal",
    "the peeked policies",
  )
  await expect(failedMove()).toHaveCount(0)
  const again: { body: any }[] = await actionCalls()
  expect(again).toHaveLength(1)
  expect(again[0].body).toEqual(failed[0].body)
  expect(again[0].body.actionId).toBe(`power-${startedAt}-3-`)
})

test("a peek whose answer was lost is asked again, and closing it that fails keeps the cards", async () => {
  const code: string = "700014"
  const startedAt: number = Date.now() - 60_000
  await alice.evaluate(() => sessionStorage.clear())
  // The server did the peek, but this browser never got the cards
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      startedAt,
      status: "presidentialPower",
      subStatus: "presidentialPower_policyPeek",
      presidentialPower: "consumed",
      currentSession: { presidentId: ALICE.uid, chancellorId: BOB.uid },
      policies: { drawPile: "liberal,fascist,liberal", board: { liberal: 0, fascist: 3 } },
    }),
  )
  await enterGame(alice, code, "/gameplay")
  const peeked: () => Promise<string | null> = () =>
    alice.evaluate((key) => sessionStorage.getItem(key), `policyPeek:${code}:3`)
  await until(async () => (await peeked()) === "liberal,fascist,liberal", "the peeked policies")
  expect((await actionCalls()).map((call) => call.body.actionId)).toEqual([`power-${startedAt}-3-`])

  await failApi("action", 409, "PAUSED")
  const done: Locator = playfulButton(alice, isNewLook ? "Put them back" : "Done")
  await done.click()
  await expect(failedMove()).toHaveText(/The game is paused for a moment\. Try again shortly\./)
  await expect(done).toBeEnabled()
  // Still there 10 seconds later, when a peek that was closed forgets its cards
  await sleep(10_500)
  expect(await peeked()).toBe("liberal,fascist,liberal")
})

test("an investigation that fails says why, and investigating again asks with the same id", async () => {
  const code: string = "700015"
  const startedAt: number = Date.now() - 60_000
  await alice.evaluate(() => sessionStorage.clear())
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      startedAt,
      status: "presidentialPower",
      subStatus: "presidentialPower_investigateLoyalty",
      currentSession: { presidentId: ALICE.uid, chancellorId: BOB.uid },
      policies: { drawPile: "liberal,fascist,liberal", board: { liberal: 0, fascist: 2 } },
    }),
  )
  await enterGame(alice, code, "/gameplay")
  await alice.getByText(INVESTIGATE).waitFor()
  const investigate: Locator = alice.getByRole("button", {
    name: /^Investigate( Investigate)?$/,
  })

  await failApi("action", 409, "PAUSED", { times: 1 })
  await choice("bob").click()
  await investigate.click()
  await expect(failedMove()).toHaveText(/The game is paused for a moment\. Try again shortly\./)
  await expect(investigate).toBeEnabled()

  await investigate.click()
  await until(async () => (await actionCalls()).length === 2, "the investigation, sent again")
  await expect(failedMove()).toHaveCount(0)
  const calls: { body: any }[] = await actionCalls()
  expect(calls.map((call) => call.body.actionId)).toEqual(
    Array(2).fill(`power-${startedAt}-2-${BOB.uid}`),
  )
  expect(calls[1].body.action).toEqual({ type: "usePower", targetId: BOB.uid })
  await until(
    async () =>
      (
        await alice.evaluate((key) => sessionStorage.getItem(key), `investigation:${code}:2`)
      )?.includes('"membership":"liberal"') === true,
    "the investigation's result",
  )
})

test("ballots show who has voted, and only show how once the vote has ended", async () => {
  const code: string = "700041"
  const session: Record<string, unknown> = { presidentId: "carol", chancellorId: "dave" }
  const firstVotes: Record<string, boolean> = { [ALICE.uid]: true, carol: true, dave: false }
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      subStatus: "election_voting",
      currentSession: { ...session, votes: firstVotes },
      connected: { [ALICE.uid]: true, [BOB.uid]: true, carol: true, dave: true, eve: true },
    }),
  )
  await Promise.all([enterGame(alice, code, "/gameplay"), enterGame(bob, code, "/gameplay")])
  // Alice has voted and sees the "Votes" list. Bob hasn't: he sees the two ballots to pick from.
  await alice
    .getByText(isNewLook ? "Waiting for bob and eve" : "Waiting for all votes...")
    .waitFor()
  await bob.getByRole("button", { name: /^Vote( Vote)?$/ }).waitFor()

  // In the old look, each player is drawn twice: in the player list (or as oneself), and in the
  // "Votes" list. The new look only has the first one
  const drawn: number = isNewLook ? 1 : 2

  /** How often each side of a player's ballot is drawn, wherever the page shows that player. */
  async function expectBallots(
    page: Page,
    name: string,
    expected: { ja?: number; nein?: number; back?: number },
  ): Promise<void> {
    const player: Locator = page
      .locator("div:visible:has(> .aspect-square [data-ballot])")
      .filter({ hasText: name })
    const seat: Locator = page.locator(".seat").filter({ hasText: name })
    for (const face of ["ja", "nein", "back"] as const) {
      await expect(
        isNewLook ? ballotsIn(seat, face) : player.locator(`[data-ballot="${face}"]`),
        `${name}'s ballot showing "${face}"`,
      ).toHaveCount(expected[face] ?? 0)
    }
  }
  // The ballots of the "Votes" list, by their picture
  const inVotesList: (page: Page, picture: string) => Locator = (page, picture) =>
    page.locator(`.z-max .bg-card-ballot-${picture}`)

  // Alice's player list and her "Votes" list show carol's and dave's ballots face down
  await expectBallots(alice, "carol", { back: drawn })
  await expectBallots(alice, "dave", { back: drawn })
  await expectBallots(alice, "bob", {})
  await expectBallots(alice, "eve", {})
  // Her own ballot is face up for her, on her picture and in the "Votes" list
  await expectBallots(alice, "alice", { ja: drawn })
  if (!isNewLook) {
    await expect(inVotesList(alice, "backcover")).toHaveCount(2)
    await expect(inVotesList(alice, "ja")).toHaveCount(1)
    await expect(inVotesList(alice, "nein")).toHaveCount(0)
  }
  // Dave's Nein is nowhere in her page, drawn or not
  await expect(shownBallots(alice, "nein")).toHaveCount(0)

  // Bob's player list shows that alice, carol and dave have voted, and no vote at all
  for (const name of ["alice", "carol", "dave"]) await expectBallots(bob, name, { back: 1 })
  await expectBallots(bob, "eve", {})
  for (const side of ["ja", "nein"] as const) await expect(shownBallots(bob, side)).toHaveCount(0)

  // The last votes are in: the server ends the vote, and every ballot is turned over
  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "election_votingEnded",
    currentSession: {
      ...session,
      hasSucceeded: true,
      votes: { ...firstVotes, [BOB.uid]: true, eve: false },
    },
  })
  for (const page of [alice, bob]) {
    await expect(page.getByText("The Government has succeeded")).toBeVisible()
    if (isNewLook) {
      await expect(page.getByRole("heading", { name: "Elected" })).toBeVisible()
      await expect(page.getByText("3 ja, 2 nein")).toBeVisible()
    }
    for (const name of ["alice", "bob", "carol"]) await expectBallots(page, name, { ja: drawn })
    for (const name of ["dave", "eve"]) await expectBallots(page, name, { nein: drawn })
    if (!isNewLook) {
      await expect(inVotesList(page, "ja")).toHaveCount(3)
      await expect(inVotesList(page, "nein")).toHaveCount(2)
    }
    await expect(shownBallots(page, "back")).toHaveCount(0)
  }

  // The result on screen is the server's: here it differs from what counting the 3 Ja would give
  await db("PATCH", `ongoingGames/${code}/currentSession`, { hasSucceeded: false })
  for (const page of [alice, bob]) {
    await expect(page.getByText("The Government has failed")).toBeVisible()
    await expect(page.getByText("The Government has succeeded")).toHaveCount(0)
    if (isNewLook) await expect(page.getByRole("heading", { name: "Rejected" })).toBeVisible()
  }
})

test("a game without this player's view asks the server for it, until it gets it", async () => {
  const code: string = "700043"
  // Last saved by an older server: the game is there, the views aren't
  await rawDb("PUT", `playerViews/${code}`, null)
  await rawDb("PUT", `ongoingGames/${code}`, gameInProgress())
  await failApi("syncView", 409, "GAME_BUSY", { times: 1 })
  await enterGame(alice, code, "/gameplay")

  const asked: () => Promise<number> = async () =>
    (await apiCalls()).filter((call) => call.endpoint === "syncView").length
  await until(async () => (await asked()) === 2, "a second request after the refusal")
  await writeViews(code)
  await expect(alice.getByText("The President is choosing their Chancellor")).toBeVisible()
  await sleep(3500)
  expect(await asked(), "nothing more to ask").toBe(2)

  // The game is closed: back to the home page
  await db("DELETE", `ongoingGames/${code}`)
  await alice.waitForURL((url) => url.pathname === "/")
})

test("a player who opens a game that is gone goes back to the home page", async () => {
  await failApi("syncView", 404, "GAME_NOT_FOUND")
  await enterGame(alice, "700044", "/gameplay")
  await alice.waitForURL((url) => url.pathname === "/")
  expect(await alice.evaluate(() => localStorage.getItem("gameCode"))).toBeFalsy()
})

test("Game info lists each team's pictures in a fixed order, the executed like the others", async () => {
  const code: string = "700042"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      players: [
        { id: ALICE.uid, name: "alice", role: "liberal", assetReference: "liberal_3" },
        { id: BOB.uid, name: "bob", role: "liberal", assetReference: "liberal_1" },
        { id: "carol", name: "carol", role: "fascist", assetReference: "fascist_snake" },
        { id: "dave", name: "dave", role: "hitler", assetReference: "hitler" },
        {
          id: "eve",
          name: "eve",
          role: "liberal",
          assetReference: "liberal_2",
          isExecuted: true,
        },
      ],
    }),
  )
  await enterGame(alice, code, "/gameplay")
  await alice.getByText("The President is choosing their Chancellor").waitFor()
  // The player list shows that eve was executed: that much is public
  await expect(executedPlayers(alice)).toHaveCount(1)
  await expect(executedPlayers(alice)).toHaveText(/eve/)

  await gameInfo(alice).click()
  const info: Locator = alice.locator(".z-max").filter({ hasText: "Game info" })
  for (const team of ["2 fascists", "3 liberals"]) {
    const count: Locator = isNewLook
      ? info.getByRole("img", { name: team, exact: true })
      : info.getByText(team)
    await expect(count).toBeVisible()
  }

  const faces: Locator = info.locator(isNewLook ? 'img[src*="portrait-"]' : '[class*="bg-player-"]')
  /** "liberal-1", from the class of the picture in the old look, and from its file in the new one. */
  const pictures: () => Promise<string[]> = () =>
    faces.evaluateAll((elements) =>
      elements.map(
        (element) =>
          /(?:bg-player|portrait)-([a-z]+(?:-[a-z0-9]+)?)/.exec(
            element.getAttribute("src") ?? element.className,
          )?.[1] ?? "",
      ),
    )
  const liberals: string[] = ["liberal-1", "liberal-2", "liberal-3"]
  const fascists: string[] = ["fascist-snake", "hitler"]
  // The new look has the liberals first
  const inPictureOrder: string[] = isNewLook
    ? [...liberals, ...fascists]
    : [...fascists, ...liberals]
  // Which team eve was on stays secret: no picture is dimmed
  const marked: Locator = isNewLook ? info.getByText("executed") : info.locator(".opacity-30")
  await expect(faces).toHaveCount(5)
  await expect(marked).toHaveCount(0)
  expect(await pictures()).toEqual(inPictureOrder)

  // The game changes while the window is open: the order stays the same
  for (const connected of [false, true, false]) {
    await db("PUT", `ongoingGames/${code}/connected/carol`, connected)
    await sleep(300)
    expect(await pictures()).toEqual(inPictureOrder)
  }
  await expect(marked).toHaveCount(0)
})

test("rejoining another game from Game history opens it without reloading the page", async () => {
  const code: string = "700006"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({ currentSession: { presidentId: BOB.uid } }),
  )
  await setGamesForSelf([
    {
      code,
      createdAt: Date.now(),
      playerCount: 5,
      startedAt: Date.now(),
      visibility: "private",
      status: "election",
      subStatus: "election_presidentChoosingChancellor",
    },
  ])

  await alice.goto("/history")
  // Gone if the page reloads: the switch to the new game must happen in place
  await alice.evaluate(() => ((window as unknown as { marker: boolean }).marker = true))
  await alice.getByRole("button", { name: "Rejoin" }).click()

  await alice.waitForURL("**/gameplay")
  await alice.getByText("The President is choosing their Chancellor").waitFor()
  expect(await alice.evaluate(() => (window as unknown as { marker?: boolean }).marker)).toBe(true)
  await until(async () => (await isConnected(code, ALICE.uid)) === true, "alice connected")
})

test("Game history explains a failed load instead of crashing", async () => {
  await failApi("getGamesForSelf", 500)
  await alice.goto("/history")
  await expect(alice.getByText("Couldn't load your games (500).")).toBeVisible()
  await expect(alice.getByRole("button", { name: "Try again" })).toBeVisible()
})

test("the waiting room recovers when the server can't be reached", async () => {
  const code: string = "700016"
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({ status: "waiting", subStatus: null, currentSession: null, startedAt: null }),
  )
  await enterGame(alice, code, "/waitingRoom")
  // No answer at all, like a phone that lost its connection
  await alice.route(apiEndpoint("startGame"), (route) => route.abort())
  await alice.route(apiEndpoint("unJoinGame"), (route) => route.abort())
  try {
    const start: Locator = alice
      .getByRole("button", { name: /^Start game( Start game)?$/ })
      .locator("visible=true")
    await start.click()
    await expect(
      alice.getByText("Couldn't reach the server.").locator("visible=true"),
    ).toBeVisible()
    await expect(start).toBeEnabled()

    await alice.getByRole("button", { name: "Leave", exact: true }).click()
    await alice.getByRole("button", { name: /^Leave & delete game/ }).click()
    await expect(alice.getByRole("alert").filter({ hasText: "leave the game" })).toHaveText(
      /Couldn't leave the game: Couldn't reach/,
    )
    await expect(alice.getByText("Leaving game...")).toHaveCount(0)
  } finally {
    await alice.unrouteAll()
  }
})

test("creating a game that fails says so and offers to try again", async () => {
  await alice.evaluate(() => localStorage.removeItem("gameCode"))
  // Slow enough to see the page trying again
  await failApi("newGame", 500, undefined, { delayMs: 1000 })
  await alice.goto("/createGame")
  await expect(alice.getByRole("alert")).toHaveText(/^Couldn't create the game: \S/)
  await expect(alice.getByText("Creating game...")).toHaveCount(0)

  await alice.getByRole("button", { name: /^Try again( Try again)?$/ }).click()
  await expect(alice.getByText("Creating game...").first()).toBeVisible()
  await expect(alice.getByRole("alert")).toHaveText(/^Couldn't create the game: \S/)
  await until(
    async () => (await apiCalls()).filter((call) => call.endpoint === "newGame").length === 2,
    "the second try",
  )
  await alice.getByRole("button", { name: /^Back( Back)?$/ }).click()
  await alice.waitForURL((url) => url.pathname === "/")
})

test("the join page still takes a code when the public games can't be loaded", async () => {
  await alice.evaluate(() => localStorage.removeItem("gameCode"))
  await alice.route(apiEndpoint("getActivePublicGames"), (route) => route.abort())
  await alice.route(apiEndpoint("joinGame"), (route) => route.abort())
  try {
    await alice.goto("/joinGame")
    await expect(alice.getByText("Enter game code")).toBeVisible()
    await expect(alice.getByText("Couldn't load the public games").first()).toBeVisible()

    // Joining with no connection: the button comes back, with the reason
    await pinBoxes(alice).first().click()
    await alice.keyboard.type("123456")
    const join: Locator = alice.getByRole("button", { name: /^Join( Join)?$/ })
    await join.click()
    await expect(alice.getByText("Error: Couldn't reach the server.")).toBeVisible()
    await expect(join).toBeEnabled()
  } finally {
    await alice.unrouteAll()
  }
})

test("every path serves the app, so /logout and /login load", async () => {
  expect((await alice.request.get("/logout")).status()).toBe(200)
  expect((await alice.request.get("/login")).status()).toBe(200)
})

test("a signed-out visitor is sent to the login page, except from the home page", async ({
  browser,
}) => {
  const visitor: Page = await (await browser.newContext()).newPage()
  for (const path of ["/history", "/joinGame", "/account"]) {
    await visitor.goto(path)
    await visitor.waitForURL((url) => url.pathname === "/login")
  }
  await visitor.goto("/")
  await expect(playfulButton(visitor, "Create game")).toBeVisible()
  expect(new URL(visitor.url()).pathname).toBe("/")
  await visitor.close()
})

test("streamer mode is saved in the account, so it follows the player to another device", async ({
  browser,
}) => {
  await db("DELETE", `users/${ALICE.uid}`)
  await alice.goto("/")
  await openMenu(alice)
  await streamerMode(alice, "off").click()
  await expect(streamerMode(alice, "on")).toBeVisible()
  // The switch of the new look moves before the setting is saved
  await expect.poll(() => db("GET", `users/${ALICE.uid}/settings`)).toEqual({ streamerMode: true })

  // A second device: same account, nothing in its storage
  const phone: Page = await playerPage(browser, ALICE)
  await phone.goto("/")
  await openMenu(phone)
  await expect(streamerMode(phone, "on")).toBeVisible()
  await phone.context().close()

  // Another player's settings are their own
  await bob.goto("/")
  await openMenu(bob)
  await expect(streamerMode(bob, "off")).toBeVisible()
  await db("DELETE", `users/${ALICE.uid}`)
})

test("the waiting room's game settings start from the player's last choices", async () => {
  const code: string = "700020"
  await db("DELETE", `users/${ALICE.uid}`)
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({ status: "waiting", subStatus: null, currentSession: null, startedAt: null }),
  )
  await enterGame(alice, code, "/waitingRoom")
  const setting: (name: string) => Locator = (name) =>
    alice.getByRole(isNewLook ? "switch" : "checkbox", { name }).first()
  const skipIntro: Locator = setting("Skip long intro")
  const hideAvatars: Locator = setting("Hide avatars in info")
  await expect(skipIntro).not.toBeChecked()
  await alice.getByText("Skip long intro").locator("visible=true").first().click()
  await until(
    async () => (await db("GET", `users/${ALICE.uid}/settings/skipLongIntro`)) === true,
    "skip long intro saved",
  )

  await alice.reload()
  await expect(skipIntro).toBeChecked()
  await expect(hideAvatars).not.toBeChecked()
  expect(await db("GET", `users/${ALICE.uid}/settings`)).toEqual({ skipLongIntro: true })
  await db("DELETE", `users/${ALICE.uid}`)
})

test("every player counts down together and moves on at the same time, even with a clock 10s off", async () => {
  const code: string = "700007"
  // Bob's device clock runs 10 seconds fast
  await bob.context().addInitScript(() => {
    const RealDate: DateConstructor = Date
    const skewMs: number = 10_000
    class SkewedDate extends RealDate {
      constructor(...args: []) {
        if (args.length === 0) super(RealDate.now() + skewMs)
        else super(...(args as unknown as [number]))
      }
      static now(): number {
        return RealDate.now() + skewMs
      }
    }
    globalThis.Date = SkewedDate as DateConstructor
  })
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      status: "election",
      subStatus: "election_voting",
      currentSession: { presidentId: "carol", chancellorId: "dave" },
    }),
  )
  await Promise.all([enterGame(alice, code, "/gameplay"), enterGame(bob, code, "/gameplay")])
  await alice.getByText("Vote", { exact: true }).first().waitFor()
  await bob.getByText("Vote", { exact: true }).first().waitFor()
  expect(
    await bob.evaluate(() => Date.now() - performance.timeOrigin - performance.now()),
  ).toBeGreaterThan(9000)

  // The last vote is in: the server shows the votes for 6 seconds
  await resetApi()
  const at: number = Date.now() + 6000
  await db("PATCH", `ongoingGames/${code}`, {
    subStatus: "election_votingEnded",
    pendingTransition: { at, kind: "beginLegislativeSession" },
    currentSession: {
      presidentId: "carol",
      chancellorId: "dave",
      hasSucceeded: true,
      votes: { [ALICE.uid]: true, [BOB.uid]: true, carol: true, dave: true, eve: false },
    },
  })

  const timers: Page[] = [alice, bob]
  // The newest number: the one before it is still there while it fades out
  const shown: (page: Page) => Promise<string> = async (page: Page) =>
    (await page.getByRole("timer").first().locator("span").last().innerText()).trim()
  for (const [msBefore, expected] of [
    // The new look counts the whole pause
    [4500, isNewLook ? "5" : ""],
    [2500, "3"],
    [1500, "2"],
    [500, "1"],
  ] as [number, string][]) {
    await sleep(at - msBefore - Date.now())
    for (const page of timers) {
      expect(await shown(page), `${msBefore}ms before the end`).toBe(expected)
    }
  }

  await sleep(at + 1500 - Date.now())
  const advances: { uid: string | undefined; receivedAt: number }[] = (await apiCalls()).filter(
    (call) => call.endpoint === "advance",
  )
  expect(new Set(advances.map((call) => call.uid))).toEqual(new Set([ALICE.uid, BOB.uid]))
  for (const call of advances) {
    expect(
      call.receivedAt,
      `${call.uid} asked ${at - call.receivedAt}ms early`,
    ).toBeGreaterThanOrEqual(at - 100)
    expect(call.receivedAt).toBeLessThan(at + 1000)
  }
})
