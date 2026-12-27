import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  actionCalls,
  ALICE,
  ballotToPick,
  BOB,
  db,
  enterGame,
  failApi,
  gameInfo,
  gameInProgress,
  isNewLook,
  pinBoxes,
  playfulButton,
  rawDb,
  expectReconnecting,
  reconnectBanner,
  resetApi,
  setPublicGames,
  signIn,
  sleep,
  streamerMode,
  type TestUser,
  until,
} from "./helpers"

/*
 * What only the new look could get wrong: its own layout, and the screens it downloads apart.
 */

test.skip(!isNewLook, "only for the new look")

const PHONE: { width: number; height: number } = { width: 390, height: 645 }
const COMPUTER: { width: number; height: number } = { width: 1280, height: 800 }

interface Box {
  x: number
  y: number
  width: number
  height: number
}

let alice: Page

async function playerPage(browser: Browser, user: TestUser): Promise<Page> {
  const page: Page = await (await browser.newContext()).newPage()
  await signIn(page, user)
  return page
}

async function boxOf(locator: Locator): Promise<Box> {
  await locator.waitFor()
  return (await locator.boundingBox()) as Box
}

test.beforeAll(async ({ browser }) => {
  alice = await playerPage(browser, ALICE)
})

test.beforeEach(async () => {
  await resetApi()
  await alice.setViewportSize(COMPUTER)
})

const voteOn: (chancellorId: string) => Record<string, unknown> = (chancellorId) =>
  gameInProgress({
    subStatus: "election_voting",
    currentSession: { presidentId: "carol", chancellorId },
  })

const discarding: (presidentId: string) => Record<string, unknown> = (presidentId) => ({
  status: "legislativeSession",
  subStatus: "legislativeSession_presidentDiscardingPolicy",
  currentSession: {
    presidentId,
    chancellorId: "dave",
    hasSucceeded: true,
    presidentPolicies: "liberal,fascist,fascist",
  },
})

test("in a low window, the ballots leave the whole Vote button free", async () => {
  const code: string = "700201"
  await db("PUT", `ongoingGames/${code}`, voteOn("dave"))
  await enterGame(alice, code, "/gameplay")
  const vote: Locator = playfulButton(alice, "Vote")
  for (const size of [
    { width: 1366, height: 625 },
    { width: 1024, height: 560 },
    { width: 932, height: 430 },
  ]) {
    await alice.setViewportSize(size)
    await ballotToPick(alice, "ja").click()
    const box: { width: number; height: number } | null = await vote.boundingBox()
    if (box === null) throw new Error("No Vote button")
    // Its corners, where a ballot would be over it. A trial click checks that nothing is
    for (const x of [10, box.width - 10]) {
      for (const y of [6, box.height - 6]) await vote.click({ position: { x, y }, trial: true })
    }
  }
  await vote.click({ position: { x: 20, y: 8 } })
  await until(async () => (await actionCalls()).length === 1, "the vote")
  expect((await actionCalls())[0].body.action).toEqual({ type: "vote", ja: true })
})

test("the cards to discard show although the network was lost since the game opened", async () => {
  const code: string = "700202"
  const pictures: Set<string | undefined> = new Set()
  alice.on("response", (response) => {
    pictures.add(new URL(response.url()).pathname.split("/").at(-1))
  })
  await db("PUT", `ongoingGames/${code}`, voteOn("dave"))
  await enterGame(alice, code, "/gameplay")
  await ballotToPick(alice, "ja").waitFor()
  // Without them, the cards are blank. The browser keeps them, except from the tests' server
  await until(
    () => pictures.has("policy-liberal.svg") && pictures.has("policy-fascist.svg"),
    "the policies' pictures",
  )

  // The app's own files. The game itself comes from the database
  await alice.route(/:5180\//, (route) => route.abort())
  await db("PATCH", `ongoingGames/${code}`, discarding(ALICE.uid))
  await expect(alice.getByText("You drew three policies")).toBeVisible()
  await alice.getByRole("button", { name: "Discard the top card, a liberal policy" }).click()
  await playfulButton(alice, "Discard").click()
  await until(async () => (await actionCalls()).length === 1, "the discard")
  await alice.unroute(/:5180\//)
})

test("a game that can't be downloaded says so, and opens with another try", async () => {
  const code: string = "700203"
  await db("PUT", `ongoingGames/${code}`, voteOn("dave"))
  await alice.route(/screens\/Table\.svelte/, (route) => route.abort())
  await enterGame(alice, code, "/gameplay")
  await expect(alice.getByText("Couldn't load this page")).toBeVisible({ timeout: 20_000 })
  await alice.unroute(/screens\/Table\.svelte/)
  await playfulButton(alice, "Try again").click()
  await expect(ballotToPick(alice, "ja")).toBeVisible({ timeout: 20_000 })
})

test("who the game waits for shows in the bar, on a phone and on a computer", async () => {
  const code: string = "700204"
  const peeking: Record<string, unknown> = {
    status: "presidentialPower",
    subStatus: "presidentialPower_policyPeek",
    currentSession: { presidentId: "carol", chancellorId: "dave" },
  }
  for (const size of [PHONE, COMPUTER]) {
    await alice.setViewportSize(size)
    for (const phase of [discarding("carol"), peeking]) {
      await db("PUT", `ongoingGames/${code}`, gameInProgress(phase))
      await db("PUT", `ongoingGames/${code}/connected/dave`, true)
      await db("PUT", `ongoingGames/${code}/connected/carol`, false)
      await enterGame(alice, code, "/gameplay")
      await expectReconnecting(alice, "carol")
      // What a player sees at its middle is the text itself, nothing over it
      const isOnTop: boolean = await reconnectBanner(alice).evaluate((element) => {
        const { x, y, width, height }: DOMRect = element.getBoundingClientRect()
        const top: Element | null = document.elementFromPoint(x + width / 2, y + height / 2)
        return element.contains(top)
      })
      expect(isOnTop).toBe(true)
    }
  }
})

test("the end screen's pillars and swords stop above the banner, next to the picture", async () => {
  for (const size of [PHONE, { width: 375, height: 553 }, COMPUTER]) {
    await alice.setViewportSize(size)
    for (const query of ["", "?team=fascist", "?n=10"]) {
      await alice.goto(`/design/ending${query}`)
      const side: Box = await boxOf(alice.locator(".hero > .side").first())
      const picture: Box = await boxOf(alice.locator(".hero > [role=img]"))
      const banner: Box = await boxOf(alice.locator(".banner"))
      expect(side.y + side.height).toBeLessThan(banner.y)
      expect(side.x + side.width).toBeLessThanOrEqual(picture.x + 1)
    }
  }
})

test("on a phone, the proposed Chancellor is in the government, then on your role card", async () => {
  const code: string = "700205"
  await alice.setViewportSize(PHONE)
  await db("PUT", `ongoingGames/${code}`, voteOn(ALICE.uid))
  await enterGame(alice, code, "/gameplay")
  const government: Locator = alice.getByRole("list", { name: "Government" })
  await expect(government.getByRole("listitem").filter({ hasText: "alice" })).toHaveText(
    /CHANCELLOR/,
  )
  await expect(ballotToPick(alice, "ja")).toBeVisible()

  await db("PATCH", `ongoingGames/${code}`, {
    status: "legislativeSession",
    subStatus: "legislativeSession_sessionEndedWithPolicyEnactment",
  })
  const ownCards: Locator = alice.getByRole("region", { name: "Your cards" })
  await expect(ownCards.getByText("CHANCELLOR", { exact: true })).toBeVisible()
  // On a computer, it is on your seat only
  await alice.setViewportSize(COMPUTER)
  await expect(ownCards.getByText("CHANCELLOR", { exact: true })).toHaveCount(0)
  await expect(alice.getByText("CHANCELLOR", { exact: true })).toHaveCount(1)
})

test("streamer mode that can't be saved is asked for once, and the switch goes back", async () => {
  await db("DELETE", `users/${ALICE.uid}`)
  await alice.evaluate(() => localStorage.removeItem("gameCode"))
  await alice.goto("/")
  let refusals: number = 0
  alice.on("console", (message) => {
    if (message.text().includes("Couldn't save streamer mode")) refusals++
  })
  const rules: any = await rawDb("GET", ".settings/rules")
  const refusing: any = structuredClone(rules)
  refusing.rules.users.$uid[".write"] = false
  await rawDb("PUT", ".settings/rules", refusing)
  try {
    await streamerMode(alice, "off").click()
    await until(() => refusals > 0, "the refusal")
    await sleep(1500)
    expect(refusals).toBe(1)
    await expect(streamerMode(alice, "off")).toBeEnabled()
  } finally {
    await rawDb("PUT", ".settings/rules", rules)
  }
  await streamerMode(alice, "off").click()
  await expect(streamerMode(alice, "on")).toBeEnabled()
  expect(await db("GET", `users/${ALICE.uid}/settings`)).toEqual({ streamerMode: true })
})

test("the code stays on screen while a finger holds Reveal, although the phone opens its menu", async () => {
  const code: string = "700206"
  await db("PUT", `users/${ALICE.uid}/settings`, { streamerMode: true })
  await db("PUT", `ongoingGames/${code}`, voteOn("dave"))
  await enterGame(alice, code, "/gameplay")
  await gameInfo(alice).click()
  const digits: Locator = alice.getByRole("dialog", { name: "Game info" }).locator(".digit")
  const reveal: Locator = playfulButton(alice, "Reveal")
  await expect(digits).toHaveText([..."••••••"])
  await reveal.dispatchEvent("touchstart")
  await expect(digits).toHaveText([...code])
  await reveal.dispatchEvent("contextmenu")
  await sleep(300)
  await expect(digits).toHaveText([...code])
  await reveal.dispatchEvent("touchend")
  await expect(digits).toHaveText([..."••••••"])
  await db("DELETE", `users/${ALICE.uid}`)
})

test("the join page takes a code while the public games load, and in a low window lets you go back", async ({
  browser,
}) => {
  const bob: Page = await playerPage(browser, BOB)
  await failApi("getActivePublicGames", 500, undefined, { times: 1, delayMs: 6000 })
  await bob.goto("/joinGame")
  await expect(pinBoxes(bob)).toBeEditable({ timeout: 5000 })
  await expect(bob.getByRole("status", { name: "Loading the public games" })).toHaveCount(2)
  await pinBoxes(bob).fill("7002")
  await expect(bob.getByText("Couldn't load the public games")).toHaveCount(2, { timeout: 10_000 })

  // Refreshing only empties the lists
  await setPublicGames([
    {
      code: "700207",
      createdAt: Date.now(),
      playerCount: 5,
      visibility: "public",
      status: "waiting",
    },
  ])
  await bob.getByRole("button", { name: "Refresh" }).first().click()
  await expect(bob.getByText("Join & play (1)")).toBeVisible()
  await expect(pinBoxes(bob)).toHaveValue("7002")

  await bob.setViewportSize({ width: 1024, height: 560 })
  const back: Locator = bob.getByRole("button", { name: "Back" })
  for (const position of [
    { x: 5, y: 5 },
    { x: 40, y: 40 },
  ]) {
    await back.click({ position, trial: true })
  }
  await bob.context().close()
})
