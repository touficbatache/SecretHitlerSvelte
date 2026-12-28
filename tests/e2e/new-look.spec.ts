import { readdirSync, readFileSync } from "node:fs"

import {
  type Browser,
  type BrowserContext,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test"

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

test("the end screen's pictures stay above the banner, and its two buttons are as high", async () => {
  for (const size of [PHONE, { width: 375, height: 553 }, COMPUTER]) {
    await alice.setViewportSize(size)
    for (const query of ["", "?team=fascist", "?n=10"]) {
      await alice.goto(`/design/ending${query}`)
      const side: Box = await boxOf(alice.locator(".hero > .side").first())
      const picture: Box = await boxOf(alice.locator(".hero > [role=img]"))
      const banner: Box = await boxOf(alice.locator(".banner"))
      expect(side.y + side.height).toBeLessThan(banner.y)
      expect(side.x + side.width).toBeLessThanOrEqual(picture.x + 1)
      // Both at once: the screen may still be opening
      const buttons: number[][] = await alice.locator(".acts > .btn").evaluateAll((all) =>
        all.map((button) => {
          const { y, height }: DOMRect = button.getBoundingClientRect()
          return [Math.round(y), Math.round(height)]
        }),
      )
      expect(buttons).toHaveLength(2)
      expect(buttons[0]).toEqual(buttons[1])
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

test("the join page shows a few public games, and the others on a page that Back closes", async ({
  browser,
}) => {
  const bob: Page = await playerPage(browser, BOB)
  await setPublicGames([])
  await bob.setViewportSize(PHONE)
  await bob.goto("/joinGame")
  await expect(bob.getByRole("heading", { name: "No one's playing right now" })).toBeVisible()
  await expect(playfulButton(bob, "Create game")).toBeVisible()

  const game: (code: string, status: string) => Record<string, unknown> = (code, status) => ({
    code,
    createdAt: Date.now() - 3 * 60_000,
    playerCount: 6,
    visibility: "public",
    status,
  })
  await setPublicGames([
    ...["700211", "700212", "700213"].map((code) => game(code, "waiting")),
    game("700214", "election"),
  ])
  await bob.getByRole("button", { name: "Refresh" }).click()
  const tickets: Locator = bob.locator("li.ticket")
  await expect(tickets).toHaveCount(3)
  await expect(tickets.first()).toContainText("6 of 10 players")
  await expect(tickets.first()).toContainText("3m ago")
  await expect(tickets.last()).toContainText("In progress")
  await expect(tickets.last()).toContainText("6 players · 3m ago")
  await pinBoxes(bob).fill("12")

  // The arrow of the page, then the browser's own
  for (const goBack of [
    () => bob.getByRole("button", { name: "Back" }).click(),
    () => bob.goBack(),
  ]) {
    await bob.getByRole("button", { name: "See 1 more" }).click()
    await expect(bob.getByRole("heading", { name: "Join & play" })).toBeVisible()
    await expect(tickets).toHaveCount(3)
    await expect(tickets.last()).toContainText("6 of 10 players")
    // A new list doesn't close it
    await bob.getByRole("button", { name: "Refresh" }).click()
    await expect(tickets).toHaveCount(3)
    await expect(pinBoxes(bob)).toHaveCount(0)
    await goBack()
    await expect(pinBoxes(bob)).toHaveValue("12")
  }

  // A computer has room for the three
  await bob.setViewportSize(COMPUTER)
  await expect(tickets).toHaveCount(4)
  await expect(bob.getByRole("button", { name: /^See/ })).toHaveCount(0)
})

test("on a phone, the game code of the Waiting room is as wide as the buttons under it", async ({
  browser,
}) => {
  const visitor: Page = await (await browser.newContext()).newPage()
  for (const width of [375, 390, 430, 600]) {
    await visitor.setViewportSize({ width, height: 800 })
    await visitor.goto("/design/waitingRoom")
    const [first, last, copy, share]: { x: number; width: number }[] = await Promise.all(
      [
        visitor.locator(".digit").first(),
        visitor.locator(".digit").last(),
        visitor.getByRole("button", { name: "Copy code" }),
        visitor.getByRole("button", { name: "Share link" }),
      ].map(async (piece) => (await piece.boundingBox()) ?? { x: NaN, width: NaN }),
    )
    expect(Math.abs(first.x - copy.x), `left side at ${width}px`).toBeLessThan(1)
    expect(
      Math.abs(last.x + last.width - share.x - share.width),
      `right side at ${width}px`,
    ).toBeLessThan(1)
  }
  await visitor.context().close()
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
  await expect(bob.getByRole("heading", { name: "Couldn't load the public games" })).toBeVisible({
    timeout: 10_000,
  })

  // Trying again only empties the lists
  await setPublicGames([
    {
      code: "700207",
      createdAt: Date.now(),
      playerCount: 5,
      visibility: "public",
      status: "waiting",
    },
  ])
  await playfulButton(bob, "Try again").click()
  await expect(bob.getByRole("img", { name: "700207" })).toBeVisible()
  await expect(bob.getByText("5 of 10 players")).toBeVisible()
  await expect(bob.getByText("No game to watch right now")).toBeVisible()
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

test("the paper of a button is as bright near its edge as further in", async ({ browser }) => {
  const zoom: number = 4
  const context: BrowserContext = await browser.newContext({
    deviceScaleFactor: zoom,
    viewport: { width: 390, height: 844 },
  })
  const page: Page = await context.newPage()
  await page.goto("/design/home")
  const button: Locator = page.getByRole("button", { name: "Create game" })
  await expect(button).toBeVisible()
  await page.waitForLoadState("networkidle")
  const shot: string = (await button.screenshot({ animations: "disabled" })).toString("base64")
  // In the lower right corner, where the paper has no teeth: just inside its rim, then further in
  const [edge, inside]: number[] = await page.evaluate(
    async ({ shot, zoom }) => {
      const image: HTMLImageElement = new Image()
      image.src = `data:image/png;base64,${shot}`
      await image.decode()
      const canvas: HTMLCanvasElement = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      const context: CanvasRenderingContext2D = canvas.getContext("2d") as CanvasRenderingContext2D
      context.drawImage(image, 0, 0)
      return [1.75, 3].map((far) => {
        const { data }: ImageData = context.getImageData(
          image.width - far * zoom,
          image.height - 4.25 * zoom,
          2,
          2 * zoom,
        )
        return data.reduce((sum, value) => sum + value, 0) / data.length
      })
    },
    { shot, zoom },
  )
  expect(Math.abs(edge - inside)).toBeLessThan(5)
  await context.close()
})

for (const zoom of [1.5, 1.6, 2.2]) {
  // 1.6 is 80% on a screen with two pixels per px
  test(`nothing shows through the frames when a px is ${zoom} pixels of the screen`, async ({
    browser,
  }) => {
    const design: string = "src/lib/design"
    const css: string = readFileSync(`${design}/frames.css`, "utf8")
    const rule: string = /border-image: (var\(--fr\)[^;]+);/.exec(css)?.[1] ?? ""
    const frames: string[] = readdirSync(`${design}/art/frames`).filter(
      (file) => !/^(coin|quilt|strip|word)/.test(file),
    )
    expect(rule).not.toBe("")
    expect(frames.length).toBeGreaterThan(20)
    const context: BrowserContext = await browser.newContext({
      deviceScaleFactor: zoom,
      viewport: { width: 420, height: 40 + frames.length * 90 },
    })
    const page: Page = await context.newPage()
    await page.setContent(
      frames
        .map((file, index) => {
          const svg: string = readFileSync(`${design}/art/frames/${file}`).toString("base64")
          return `<div style="position:absolute; left:10.3px; top:${10 + index * 90.37}px;
            width:${
              90.4 + (index % 8) * 9.7
            }px; height:67px; --fr:url(data:image/svg+xml;base64,${svg});
            border:0 solid transparent; border-image:${rule}"></div>`
        })
        .join(""),
    )
    // The same picture on white and on black, or something is see-through
    const shots: string[] = []
    for (const colour of ["#fff", "#000"]) {
      await page.evaluate((value) => (document.body.style.background = value), colour)
      shots.push((await page.screenshot()).toString("base64"))
    }
    const showThrough: number[] = await page.evaluate(
      async ({ shots, zoom }) => {
        const pictures: CanvasRenderingContext2D[] = await Promise.all(
          shots.map(async (shot) => {
            const image: HTMLImageElement = new Image()
            image.src = `data:image/png;base64,${shot}`
            await image.decode()
            const canvas: HTMLCanvasElement = document.createElement("canvas")
            canvas.width = image.width
            canvas.height = image.height
            const context: CanvasRenderingContext2D = canvas.getContext(
              "2d",
            ) as CanvasRenderingContext2D
            context.drawImage(image, 0, 0)
            return context
          }),
        )
        return [...document.querySelectorAll("div")].map((frame) => {
          // Along the four sides, just inside the teeth
          const { left, top, right, bottom } = frame.getBoundingClientRect()
          const sides: number[][] = [
            [left + 3.6, top + 3.6, right - 3.6, top + 3.6],
            [left + 3.6, bottom - 3.6, right - 3.6, bottom - 3.6],
            [left + 3.6, top + 3.6, left + 3.6, bottom - 3.6],
            [right - 3.6, top + 3.6, right - 3.6, bottom - 3.6],
          ]
          const differences: number[] = sides.flatMap(([x, y, toX, toY]) => {
            const [onWhite, onBlack]: Uint8ClampedArray[] = pictures.map(
              (picture) =>
                picture.getImageData(
                  Math.floor(x * zoom),
                  Math.floor(y * zoom),
                  Math.max(1, Math.round((toX - x) * zoom)),
                  Math.max(1, Math.round((toY - y) * zoom)),
                ).data,
            )
            return Array.from(onWhite, (value, index) => Math.abs(value - onBlack[index]))
          })
          return Math.max(...differences)
        })
      },
      { shots, zoom },
    )
    expect(frames.filter((_, index) => showThrough[index] > 5)).toEqual([])
    await context.close()
  })
}

test("no line crosses the paper of a window when the page is zoomed out", async ({ browser }) => {
  const zoom: number = 1.6
  const context: BrowserContext = await browser.newContext({
    deviceScaleFactor: zoom,
    viewport: { width: 390, height: 844 },
  })
  const page: Page = await context.newPage()
  await page.goto("/design/account?step=merge")
  const panel: Locator = page.locator(".panel").first()
  await expect(panel).toBeVisible()
  await page.waitForLoadState("networkidle")
  const shot: string = (await panel.screenshot({ animations: "disabled" })).toString("base64")
  // How bright each row is, between the line of the frame and the title
  const rows: number[] = await page.evaluate(
    async ({ shot, zoom }) => {
      const image: HTMLImageElement = new Image()
      image.src = `data:image/png;base64,${shot}`
      await image.decode()
      const canvas: HTMLCanvasElement = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      const context: CanvasRenderingContext2D = canvas.getContext("2d") as CanvasRenderingContext2D
      context.drawImage(image, 0, 0)
      const first: number = Math.ceil(15 * zoom)
      return Array.from({ length: Math.floor(8 * zoom) }, (_, row) => {
        const { data }: ImageData = context.getImageData(40 * zoom, first + row, 60 * zoom, 1)
        return data.reduce((sum, value) => sum + value, 0) / data.length
      })
    },
    { shot, zoom },
  )
  expect(Math.max(...rows) - Math.min(...rows)).toBeLessThan(4)
  await context.close()
})
