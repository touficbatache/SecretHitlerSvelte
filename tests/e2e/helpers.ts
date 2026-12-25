import { expect, type Locator, type Page } from "@playwright/test"

/** The emulators' project. The full games run in another one (see playwright.full.config.ts). */
export const PROJECT_ID: string = process.env.E2E_PROJECT_ID ?? "demo-shtest"
const AUTH_EMULATOR: string = "http://127.0.0.1:9099"
const DATABASE_EMULATOR: string = "http://127.0.0.1:9000"
const DATABASE_NAMESPACE: string = `ns=${PROJECT_ID}-default-rtdb`
export const FAKE_API_PORT: number = 8790
const FAKE_API: string = `http://127.0.0.1:${FAKE_API_PORT}`
const ADMIN: Record<string, string> = {
  Authorization: "Bearer owner",
  "Content-Type": "application/json",
}

export interface TestUser {
  uid: string
  /** Their nickname, if they have chosen one. */
  name?: string
  phoneNumber: string
  /** Every test player also has a verified email and a password, unless this is set. */
  phoneOnly?: boolean
}

/** The email of a test player who isn't phone-only. */
export const emailOf: (user: TestUser) => string = (user) => `${user.uid}@example.com`
/** Every test player's password. */
export const PASSWORD: string = "test-password"

export const ALICE: TestUser = { uid: "alice-uid", name: "alice", phoneNumber: "+15550000001" }
export const BOB: TestUser = { uid: "bob-uid", name: "bob", phoneNumber: "+15550000002" }
/** Not a player of the tests' games: they only watch them. */
export const SAM: TestUser = { uid: "sam-uid", name: "sam", phoneNumber: "+15550000004" }
/** Signed up, but hasn't chosen a nickname yet. */
export const NEWCOMER: TestUser = { uid: "newcomer-uid", phoneNumber: "+15550000003" }

export const sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Reads or writes the database emulator as an admin, bypassing the security rules. A write to a
 * game also writes what each player sees of it, like the API does with every move.
 */
export async function db(method: string, path: string, body?: unknown): Promise<any> {
  const result: any = await rawDb(method, path, body)
  const [node, code, child] = path.split("/")
  if (method !== "GET" && node === "ongoingGames" && code !== undefined && child !== "connected") {
    await writeViews(code)
  }
  return result
}

/** Nobody's id, for what a spectator sees: a player's id can't have a "#". */
const SPECTATOR_ID: string = "#spectator"

/**
 * Writes the players' and the spectators' views of a game, as the API does (player-views.ts in its repository), with
 * a revision one higher each time. A move in a test has to be a single write, like the API's.
 */
export async function writeViews(code: string): Promise<void> {
  const game: any = await rawDb("GET", `ongoingGames/${code}`)
  if (game !== null) {
    game.rev = (game.rev ?? 0) + 1
    await rawDb("PUT", `ongoingGames/${code}/rev`, game.rev)
  }
  const views: Record<string, unknown> | null =
    game &&
    Object.fromEntries(game.players.map((player: any) => [player.id, viewOf(game, player.id)]))
  await rawDb("PUT", `playerViews/${code}`, views)
  // Anyone can watch a public game that has started
  const canWatch: boolean = game?.visibility === "public" && game.status !== "waiting"
  await rawDb(
    "PUT",
    `spectatorViews/${code}`,
    canWatch ? { ...viewOf(game, SPECTATOR_ID), nextGameCode: undefined } : null,
  )
}

/** The same as `db`, without writing the players' views. */
export async function rawDb(method: string, path: string, body?: unknown): Promise<any> {
  const res: Response = await fetch(`${DATABASE_EMULATOR}/${path}.json?${DATABASE_NAMESPACE}`, {
    method,
    headers: ADMIN,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text: string = await res.text()
  // Without the rest of the path, which has the game's code
  if (!res.ok) throw new Error(`${method} ${path.split("/")[0]}: ${res.status} ${text}`)
  return JSON.parse(text)
}

export const isConnected: (code: string, uid: string) => Promise<boolean | null> = (code, uid) =>
  db("GET", `ongoingGames/${code}/connected/${uid}`)

/** Polls until `predicate` holds. */
export async function until(
  predicate: () => Promise<boolean> | boolean,
  what: string,
  timeoutMs: number = 15_000,
): Promise<void> {
  const start: number = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await predicate()) return
    await sleep(100)
  }
  throw new Error(`Timed out waiting for: ${what}`)
}

/** Records every value written to a database node, through the emulator's streaming API. */
export function recordValues(path: string): { values: unknown[]; stop: () => void } {
  const values: unknown[] = []
  const controller: AbortController = new AbortController()
  ;(async () => {
    const res: Response = await fetch(`${DATABASE_EMULATOR}/${path}.json?${DATABASE_NAMESPACE}`, {
      headers: { ...ADMIN, Accept: "text/event-stream" },
      signal: controller.signal,
    })
    const decoder: TextDecoder = new TextDecoder()
    let buffer: string = ""
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      buffer += decoder.decode(chunk, { stream: true })
      let end: number
      while ((end = buffer.indexOf("\n\n")) >= 0) {
        const event: string = buffer.slice(0, end)
        buffer = buffer.slice(end + 2)
        const data: string | undefined = event.split("\n").find((l) => l.startsWith("data: "))
        if (event.startsWith("event: put") && data) values.push(JSON.parse(data.slice(6)).data)
      }
    }
  })().catch(() => undefined)
  return { values, stop: () => controller.abort() }
}

export async function createUsers(users: TestUser[]): Promise<void> {
  const res: Response = await fetch(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:batchCreate`,
    {
      method: "POST",
      headers: ADMIN,
      body: JSON.stringify({
        users: users.map((u) => ({
          localId: u.uid,
          phoneNumber: u.phoneNumber,
          displayName: u.name,
          ...(u.phoneOnly ? {} : { email: emailOf(u), emailVerified: true, rawPassword: PASSWORD }),
        })),
      }),
    },
  )
  if (!res.ok) throw new Error(`Creating users: ${res.status} ${await res.text()}`)
}

/** Changes a player's account behind the app's back. The app sees it when it's next opened. */
export async function updateUser(user: TestUser, changes: Record<string, unknown>): Promise<void> {
  const res: Response = await fetch(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:update`,
    { method: "POST", headers: ADMIN, body: JSON.stringify({ localId: user.uid, ...changes }) },
  )
  if (!res.ok) throw new Error(`Updating a user: ${res.status} ${await res.text()}`)
}

async function latestVerificationCode(phoneNumber: string): Promise<string | undefined> {
  const res: Response = await fetch(
    `${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/verificationCodes`,
  )
  const { verificationCodes } = (await res.json()) as {
    verificationCodes: { phoneNumber: string; code: string }[]
  }
  return verificationCodes.filter((c) => c.phoneNumber === phoneNumber).at(-1)?.code
}

/**
 * The last link the auth emulator "emailed" to this address, or undefined. Its emails aren't sent
 * anywhere. Requesting the link does what a player does by opening it.
 */
export async function latestEmailLink(
  email: string,
  type: "VERIFY_EMAIL" | "PASSWORD_RESET",
): Promise<string | undefined> {
  const res: Response = await fetch(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/oobCodes`)
  const { oobCodes } = (await res.json()) as {
    oobCodes: { email: string; requestType: string; oobLink: string }[]
  }
  return oobCodes.filter((c) => c.email === email && c.requestType === type).at(-1)?.oobLink
}

/** Opens the last verification link sent to this address, once it is there. */
export async function openVerificationLink(email: string): Promise<void> {
  let link: string | undefined
  await until(async () => {
    link = await latestEmailLink(email, "VERIFY_EMAIL")
    return link !== undefined
  }, "the verification email")
  const res: Response = await fetch(link as string)
  if (!res.ok) throw new Error(`Opening a verification link: ${res.status}`)
}

/** A playful button: its label is drawn twice, so its name reads "Label Label". */
export const playfulButton: (within: Locator | Page, label: string) => Locator = (within, label) =>
  within.getByRole("button", { name: new RegExp(`^${label}( ${label})?$`) })

/** The boxes of the page's code field (PinInput.svelte), or those inside `within`. */
export const pinBoxes: (page: Page, within?: string) => Locator = (page, within = "body") =>
  page.locator(`${within} input[inputmode="numeric"]`)

/** Presses "Send OTP", and returns the code the auth emulator "sent" to the player. */
export async function sendSmsCode(within: Locator | Page, user: TestUser): Promise<string> {
  const previousCode: string | undefined = await latestVerificationCode(user.phoneNumber)
  await playfulButton(within, "Send OTP").click()
  let code: string | undefined
  await until(async () => {
    code = await latestVerificationCode(user.phoneNumber)
    return code !== undefined && code !== previousCode
  }, `SMS code for ${user.name ?? user.uid}`)
  await within.locator('input[inputmode="numeric"]').first().waitFor()
  return code as string
}

/**
 * Asks for a sign-in code on the login page, and returns the one the auth emulator "sent".
 * `path` is a page that sends signed-out visitors to the login page.
 */
export async function requestSmsCode(
  page: Page,
  user: TestUser,
  path: string = "/login",
): Promise<string> {
  await page.goto(path)
  await playfulButton(page, "Use my phone number").click()
  const sendButton: Locator = playfulButton(page, "Send OTP")
  await page.locator('input[type="tel"]').fill(user.phoneNumber)
  await expect(sendButton).toBeEnabled()
  return sendSmsCode(page, user)
}

/** Signs in through the login page, reading the SMS code from the auth emulator. */
export async function signIn(page: Page, user: TestUser, path?: string): Promise<void> {
  const code: string = await requestSmsCode(page, user, path)
  await pinBoxes(page).first().click()
  await page.keyboard.type(code)
  await playfulButton(page, "Sign in").click()
  await page.waitForURL((url) => url.pathname !== "/login")
}

/** Small phones, with the browser's own bars: an iPhone SE and an iPhone 14. */
const SMALL_SCREENS: { width: number; height: number }[] = [
  { width: 375, height: 553 },
  { width: 390, height: 664 },
]

/**
 * Checks that an account screen can be used on small phones: scrolled like a player does, it shows
 * all of its title at the top and all of its last button at the bottom, with nothing over them.
 */
export async function expectFitsSmallPhones(page: Page, lastButton: Locator): Promise<void> {
  const initialSize: { width: number; height: number } | null = page.viewportSize()
  const title: Locator = page.getByRole("heading", { level: 1 })
  for (const size of SMALL_SCREENS) {
    await page.setViewportSize(size)
    await page.mouse.move(size.width / 2, size.height / 2)
    // Scrolled with the wheel: a click would also scroll places that players can't
    await page.mouse.wheel(0, -5000)
    await expect(title).toBeInViewport({ ratio: 1 })
    await page.mouse.wheel(0, 5000)
    await expect(lastButton).toBeInViewport({ ratio: 1 })
    await lastButton.click({ trial: true })
  }
  if (initialSize !== null) await page.setViewportSize(initialSize)
}

/** Makes `code` the player's current game, like joining or rejoining it, and opens `path`. */
export async function enterGame(page: Page, code: string, path: string): Promise<void> {
  // Where the app remembers the current game (see src/lib/local_session.ts)
  await page.evaluate((code) => localStorage.setItem("gameCode", code), code)
  await page.goto(path)
}

export async function apiCalls(): Promise<
  { endpoint: string; body: any; uid: string | undefined; receivedAt: number }[]
> {
  return (await fetch(`${FAKE_API}/__calls`)).json()
}

export async function resetApi(): Promise<void> {
  await fetch(`${FAKE_API}/__reset`, { method: "POST" })
}

/**
 * Makes an endpoint fail with this status, and this error code if given: every call, or only the
 * next `times` calls. `delayMs` makes the failing answers slow.
 */
export async function failApi(
  endpoint: string,
  status: number,
  code?: string,
  { times, delayMs }: { times?: number; delayMs?: number } = {},
): Promise<void> {
  await fetch(`${FAKE_API}/__fail`, {
    method: "POST",
    body: JSON.stringify({ endpoint, status, code, times, delayMs }),
  })
}

/** The moves sent to /action since the last reset. */
export async function actionCalls(): Promise<{ body: any; uid: string | undefined }[]> {
  return (await apiCalls()).filter((call) => call.endpoint === "action")
}

export async function setGamesForSelf(games: unknown[]): Promise<void> {
  await fetch(`${FAKE_API}/__games`, { method: "POST", body: JSON.stringify(games) })
}

/** The board in words (see boardText), which the page only has for screen readers. */
export const board: (page: Page) => Locator = (page) => page.locator("[data-rev]")

export async function setPublicGames(games: unknown[]): Promise<void> {
  await fetch(`${FAKE_API}/__publicGames`, { method: "POST", body: JSON.stringify(games) })
}

export const reconnectBanner: (page: Page) => Locator = (page) =>
  page.getByRole("status").filter({ hasText: "to reconnect" })

export async function expectBannerText(page: Page, text: string): Promise<void> {
  await expect(reconnectBanner(page)).toHaveText(text, { timeout: 8000 })
}

/**
 * What a player may see of a game: a short version of the API's own code, which is what decides.
 * `undefined` values aren't written.
 */
function viewOf(game: any, viewerId: string): Record<string, unknown> {
  const viewer: any = game.players.find((player: any) => player.id === viewerId)
  const session: any = game.currentSession
  const isVoteOpen: boolean = game.subStatus === "election_voting"
  const knowsRoles: boolean =
    game.status === "gameEnded" ||
    viewer?.role === "fascist" ||
    (viewer?.role === "hitler" && game.players.length < 7)
  const count: (cards?: string) => number = (cards) => cards?.split(",").length ?? 0
  const { liberal = 0, fascist = 0 } = game.policies?.discardPile ?? {}

  const isPresident: boolean = session?.presidentId === viewerId
  const isChancellor: boolean = session?.chancellorId === viewerId
  const hand: string | undefined = {
    legislativeSession_presidentDiscardingPolicy: isPresident && session?.presidentPolicies,
    legislativeSession_chancellorDiscardingPolicy: isChancellor && session?.chancellorPolicies,
    legislativeSession_chancellorSeekingVeto:
      (isPresident || isChancellor) && session?.chancellorPolicies,
  }[game.subStatus as string]

  return {
    schema: 1,
    rev: game.rev,
    ownerId: game.ownerId,
    visibility: game.visibility,
    gameType: game.gameType,
    startedAt: game.startedAt,
    settings: game.settings,
    pendingTransition: game.pendingTransition,
    status: game.status,
    subStatus: game.subStatus,
    presidentialPower: game.presidentialPower,
    players: game.players.map((player: any) => ({
      id: player.id,
      name: player.name,
      isExecuted: player.isExecuted,
      isInvestigated: player.isInvestigated,
      ...(player.id === viewerId || knowsRoles
        ? {
            role: player.role,
            assetReference: player.assetReference,
            membership: player.role === "liberal" ? "liberal" : "fascist",
          }
        : {}),
    })),
    nextGameCode: game.nextGameCode,
    pictures: game.players.map((player: any) => player.assetReference).sort(),
    electionTracker: game.electionTracker,
    lastSuccessfulPresidentId: game.lastSuccessfulPresidentId,
    lastSuccessfulChancellorId: game.lastSuccessfulChancellorId,
    policies: {
      board: game.policies?.board,
      drawPileCount: count(game.policies?.drawPile),
      discardPileCount: liberal + fascist,
    },
    specialElectionPlayer: game.specialElectionPlayer,
    currentSession: session && {
      presidentId: session.presidentId,
      chancellorId: session.chancellorId,
      voted: Object.fromEntries(Object.keys(session.votes ?? {}).map((id) => [id, true])),
      votes: isVoteOpen ? undefined : session.votes,
      hasSucceeded: session.hasSucceeded,
      isVetoRefused: session.isVetoRefused,
      beingInvestigatedPlayerId: session.beingInvestigatedPlayerId,
      enactedPolicy: session.enactedPolicy,
      executedPlayerId: session.executedPlayerId,
    },
    ownVote: isVoteOpen ? session?.votes?.[viewerId] : undefined,
    hand: hand || undefined,
  }
}

interface PlayerRecord {
  id: string
  name: string
  role: string
  assetReference: string
  isExecuted?: boolean
}

/** A 5-player game in progress: alice and bob are real players, the others only exist here. */
export function gameInProgress(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const players: PlayerRecord[] = [
    { id: ALICE.uid, name: "alice", role: "liberal", assetReference: "liberal_1" },
    { id: BOB.uid, name: "bob", role: "liberal", assetReference: "liberal_2" },
    { id: "carol", name: "carol", role: "fascist", assetReference: "fascist_frog" },
    { id: "dave", name: "dave", role: "hitler", assetReference: "hitler" },
    { id: "eve", name: "eve", role: "liberal", assetReference: "liberal_3" },
  ]
  return {
    ownerId: ALICE.uid,
    createdAt: Date.now(),
    startedAt: Date.now() - 60_000,
    players,
    connected: { [ALICE.uid]: false, [BOB.uid]: false, carol: true, dave: true, eve: true },
    gameType: "fiveSix",
    executiveActions: { 3: "policyPeek", 4: "execution", 5: "execution" },
    settings: { hidePicsGameInfo: false, skipLongIntro: true },
    visibility: "private",
    electionTracker: 0,
    status: "election",
    subStatus: "election_presidentChoosingChancellor",
    currentSession: { presidentId: "carol" },
    policies: {
      drawPile: "liberal,liberal,fascist,fascist,fascist",
      board: { liberal: 0, fascist: 0 },
    },
    ...overrides,
  }
}
