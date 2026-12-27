import { type Browser, expect, type Locator, type Page, test } from "@playwright/test"

import {
  ALICE,
  apiCalls,
  BOB,
  createUsers,
  db,
  enterGame,
  failApi,
  gameInProgress,
  isNewLook,
  playfulButton,
  resetApi,
  signIn,
  sleep,
  type TestUser,
  waitingRoomText,
} from "./helpers"

/*
 * Join links: opening /join/<code> joins that game, once, whatever the player still has to do
 * first, and the code doesn't stay in the address bar.
 */

let alice: Page

test.beforeAll(async ({ browser }) => {
  alice = await newPage(browser)
  await signIn(alice, ALICE)
})

test.beforeEach(async () => {
  await resetApi()
  await db("DELETE", `users/${ALICE.uid}`)
  await alice.goto("/login")
  await alice.evaluate(() => localStorage.removeItem("gameCode"))
})

async function newPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage()
}

/** A lobby with this player already in it: the fake API accepts a join, but writes nothing. */
async function putLobby(code: string, user: TestUser): Promise<void> {
  await db(
    "PUT",
    `ongoingGames/${code}`,
    gameInProgress({
      ownerId: "carol",
      players: [
        { id: "carol", name: "carol" },
        { id: user.uid, name: user.name ?? "dana" },
      ],
      connected: { [user.uid]: false, carol: true },
      status: "waiting",
      subStatus: null,
      currentSession: null,
      startedAt: null,
    }),
  )
}

/** The codes sent to /joinGame since the last reset, after the time for one too many to arrive. */
async function joins(): Promise<unknown[]> {
  await sleep(1500)
  return (await apiCalls())
    .filter((call) => call.endpoint === "joinGame")
    .map((call) => call.body.code)
}

const pathOf: (page: Page) => string = (page) => new URL(page.url()).pathname

test("a signed-in player joins, also with a code that starts with 0, and the code leaves the address bar", async () => {
  const code: string = "012345"
  await putLobby(code, ALICE)
  await alice.goto("/history")
  await alice.goto(`/join/${code}`)
  await waitingRoomText(alice).waitFor()
  expect(await joins()).toEqual([code])
  expect(pathOf(alice)).toBe("/waitingRoom")
  // Nor is it left in the browser's history
  await alice.goBack()
  await alice.waitForURL("**/history")
})

test("a signed-out player signs in first, then joins", async ({ browser }) => {
  const code: string = "700071"
  await putLobby(code, BOB)
  const page: Page = await newPage(browser)
  await signIn(page, BOB, `/join/${code}`)
  await waitingRoomText(page).waitFor()
  expect(await joins()).toEqual([code])
  expect(page.url()).not.toContain(code)
  await page.context().close()
})

test("a newcomer signs in and chooses a nickname, then joins once, without a reload", async ({
  browser,
}) => {
  const user: TestUser = { uid: "newcomer-join-uid", phoneNumber: "+15550000013" }
  await createUsers([user])
  const code: string = "700072"
  await putLobby(code, user)
  const page: Page = await newPage(browser)
  await signIn(page, user, `/join/${code}`)
  await page.getByText("Choose a nickname").waitFor()
  expect(await joins()).toEqual([])

  // Gone if the page reloads
  await page.evaluate(() => ((window as unknown as { marker: boolean }).marker = true))
  await page.getByLabel("Your nickname").fill("dana")
  await playfulButton(page, "Save").click()
  await waitingRoomText(page).waitFor()
  expect(await joins()).toEqual([code])
  expect(pathOf(page)).toBe("/waitingRoom")
  expect(await page.evaluate(() => (window as unknown as { marker?: boolean }).marker)).toBe(true)
  await page.context().close()
})

test("a player in another game is asked first: they can stay in it, or join the new one", async () => {
  const current: string = "700073"
  const other: string = "700074"
  await db("PUT", `ongoingGames/${current}`, gameInProgress())
  await putLobby(other, ALICE)
  const question: Locator = alice.getByText("Leave your current game for now and join this one?")

  await enterGame(alice, current, `/join/${other}`)
  await question.waitFor()
  await playfulButton(alice, "Stay").click()
  await alice.waitForURL("**/gameplay")
  expect(await joins()).toEqual([])

  await alice.goto(`/join/${other}`)
  await question.waitFor()
  await playfulButton(alice, "Join").click()
  await waitingRoomText(alice).waitFor()
  expect(await joins()).toEqual([other])
  expect(pathOf(alice)).toBe("/waitingRoom")
})

test("a player already in that game just goes back in", async () => {
  const code: string = "700075"
  await db("PUT", `ongoingGames/${code}`, gameInProgress())
  await enterGame(alice, code, `/join/${code}`)
  await alice.waitForURL("**/gameplay")
  expect(await joins()).toEqual([])
})

test("a full, started or missing game says why, with a way home and another try", async () => {
  const code: string = "700076"
  await putLobby(code, ALICE)
  const failure: Locator = alice.getByRole("alert")
  for (const [status, error] of [
    [409, "GAME_FULL"],
    [409, "GAME_STARTED"],
    [404, "GAME_NOT_FOUND"],
  ] as const) {
    await failApi("joinGame", status, error)
    await alice.goto(`/join/${code}`)
    await expect(failure).toHaveText("Couldn't join the game: Failure requested by the test")
    await playfulButton(alice, "Home").click()
    await alice.waitForURL((url) => url.pathname === "/")
  }

  // Someone left the full game: the next try works
  await failApi("joinGame", 409, "GAME_FULL", { times: 1 })
  await alice.goto(`/join/${code}`)
  await expect(failure).toBeVisible()
  await playfulButton(alice, "Try again").click()
  await waitingRoomText(alice).waitFor()
  expect(pathOf(alice)).toBe("/waitingRoom")
})

test("a link that isn't a game's says so, even signed out", async ({ browser }) => {
  const visitor: Page = await newPage(browser)
  await visitor.goto("/join/12")
  await expect(visitor.getByRole("alert")).toHaveText(/^This link doesn't lead to a game/)
  expect(await joins()).toEqual([])
  await visitor.context().close()
})

/** Replaces the browser's share window and clipboard, to see what the app gives them. */
async function recordSharing(page: Page, hasShare: boolean): Promise<() => Promise<unknown>> {
  await page.evaluate((hasShare) => {
    const record: { shared: string[]; copied: string[] } = { shared: [], copied: [] }
    ;(window as unknown as { record: unknown }).record = record
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: hasShare
        ? async ({ url }: { url: string }) => {
            record.shared.push(url)
          }
        : undefined,
    })
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          record.copied.push(text)
        },
      },
    })
  }, hasShare)
  return () => page.evaluate(() => (window as unknown as { record: unknown }).record)
}

test("the waiting room shares the join link, or copies it where the browser can't share", async () => {
  const code: string = "700077"
  await putLobby(code, ALICE)
  await enterGame(alice, code, "/waitingRoom")
  await waitingRoomText(alice).waitFor()
  const link: string = `${new URL(alice.url()).origin}/join/${code}`

  let recorded: () => Promise<unknown> = await recordSharing(alice, true)
  await playfulButton(alice, "Share link").click()
  await expect.poll(recorded).toEqual({ shared: [link], copied: [] })

  recorded = await recordSharing(alice, false)
  await playfulButton(alice, "Share link").click()
  await expect(playfulButton(alice, "Link copied")).toBeVisible()
  expect(await recorded()).toEqual({ shared: [], copied: [link] })
})

test('"Copy code" says that the code is copied, then goes back', async () => {
  test.skip(!isNewLook, "Today's look has an icon without text")
  const code: string = "700079"
  await putLobby(code, ALICE)
  await enterGame(alice, code, "/waitingRoom")
  await waitingRoomText(alice).waitFor()
  const recorded: () => Promise<unknown> = await recordSharing(alice, false)
  await alice.getByRole("button", { name: "Copy code" }).click()
  await expect(alice.getByRole("button", { name: "Code copied" })).toBeVisible()
  expect(await recorded()).toEqual({ shared: [], copied: [code] })
  await expect(alice.getByRole("button", { name: "Copy code" })).toBeVisible()
})

test("in streamer mode the link is copied, as the browser's share window would show the code", async () => {
  const code: string = "700078"
  await db("PUT", `users/${ALICE.uid}/settings`, { streamerMode: true })
  await putLobby(code, ALICE)
  await enterGame(alice, code, "/waitingRoom")
  await waitingRoomText(alice).waitFor()
  const recorded: () => Promise<unknown> = await recordSharing(alice, true)
  await playfulButton(alice, "Share link").click()
  await expect(playfulButton(alice, "Link copied")).toBeVisible()
  const link: string = `${new URL(alice.url()).origin}/join/${code}`
  expect(await recorded()).toEqual({ shared: [], copied: [link] })
  expect(await alice.locator("body").innerText()).not.toContain(code)
})
