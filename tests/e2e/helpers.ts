import {
  type BrowserContext,
  expect,
  type Locator,
  type Page,
  type Route,
  test,
} from "@playwright/test"

import type * as PlayerStats from "../../src/lib/stats"

import type { MergeGames } from "./fake-api"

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

/** False in `npm run test:e2e:old`, which runs the tests in the old look (see docs/old-look.md). */
export const isNewLook: boolean = process.env.DESIGN !== "old"

export interface TestUser {
  uid: string
  /** Their nickname, if they have chosen one. */
  name?: string
  /** Or "" without one. */
  phoneNumber: string
  /** Every test player also has a verified email and a password, unless this is set. */
  phoneOnly?: boolean
  /** Signs in with Google instead of a password, and has the same name there. */
  usesGoogle?: boolean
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
    game.key = `${game.createdAt ?? 0}-${code}`
    await rawDb("PATCH", `ongoingGames/${code}`, { rev: game.rev, key: game.key })
  }
  const views: Record<string, unknown> | null =
    game &&
    Object.fromEntries(game.players.map((player: any) => [player.id, viewOf(game, player.id)]))
  await rawDb("PUT", `playerViews/${code}`, views)
  await rawDb("PUT", `spectatorViews/${code}`, game && spectatorViewOf(game))
}

/** Anyone can watch a public game that has started. */
function spectatorViewOf(game: any): Record<string, unknown> | null {
  const canWatch: boolean = game.visibility === "public" && game.status !== "waiting"
  return canWatch ? { ...viewOf(game, SPECTATOR_ID), nextGameCode: undefined } : null
}

/**
 * Archives a game in a single write, as the API does when it ends or is given up: the players and
 * those who watch keep their last view of it, under the key that this returns, and nothing stays
 * under its code. Without `endedAt`, a finished game ended just now.
 */
export async function archiveGame(code: string, { endedAt }: { endedAt?: number } = {}) {
  const game: any = await rawDb("GET", `ongoingGames/${code}`)
  const watchers: string[] = Object.keys((await rawDb("GET", `watchers/${code}`)) ?? {})
  const forWatchers: Record<string, unknown> | null = spectatorViewOf(game)
  const views: Record<string, any> = {
    ...(forWatchers && Object.fromEntries(watchers.map((id) => [id, forWatchers]))),
    ...Object.fromEntries(game.players.map(({ id }: any) => [id, viewOf(game, id)])),
  }
  for (const view of Object.values(views)) {
    view.pendingTransition = undefined
    if (game.status === "gameEnded") view.endedAt = endedAt ?? Date.now()
  }
  await removeGame(code, { [`archivedViews/${game.key}`]: views })
  return game.key as string
}

/** Closes a lobby in a single write, as the API does when nobody joined or left for an hour. */
export async function closeLobby(code: string): Promise<void> {
  const { key, players }: any = await rawDb("GET", `ongoingGames/${code}`)
  const note: Record<string, unknown> = {
    status: "deleted",
    reason: "inactive",
    closedAt: Date.now(),
  }
  await removeGame(code, {
    [`archivedViews/${key}`]: Object.fromEntries(players.map(({ id }: any) => [id, note])),
  })
}

async function removeGame(code: string, archive: Record<string, unknown>): Promise<void> {
  const nodes: string[] = ["ongoingGames", "playerViews", "spectatorViews", "watchers", "reactions"]
  await rawDb("PATCH", "", {
    ...Object.fromEntries(nodes.map((node) => [`${node}/${code}`, null])),
    ...archive,
  })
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

const googleAccountOf: (user: TestUser) => Record<string, string | undefined> = (user) => ({
  providerId: "google.com",
  rawId: `google-${user.uid}`,
  email: emailOf(user),
  displayName: user.name,
})

export async function createUsers(users: TestUser[]): Promise<void> {
  const res: Response = await fetch(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:batchCreate`,
    {
      method: "POST",
      headers: ADMIN,
      body: JSON.stringify({
        users: users.map((u) => ({
          localId: u.uid,
          phoneNumber: u.phoneNumber || undefined,
          displayName: u.name,
          ...(u.phoneOnly ? {} : { email: emailOf(u), emailVerified: true }),
          ...(u.phoneOnly || u.usesGoogle ? {} : { rawPassword: PASSWORD }),
          ...(u.usesGoogle ? { providerUserInfo: [googleAccountOf(u)] } : {}),
        })),
      }),
    },
  )
  if (!res.ok) throw new Error(`Creating users: ${res.status} ${await res.text()}`)
}

let newUserCount: number = 0

/** The number of a new player, and their id with it. */
function newUserIds(kind: string): { uid: string; phoneNumber: string } {
  // After a failed test, Playwright goes on in another worker, which counts from 1 again
  const worker: number = test.info().workerIndex + 1
  const id: number = ++newUserCount
  return {
    uid: `${kind}-${worker}-${id}-uid`,
    phoneNumber: `+1555${String(worker).padStart(4, "0")}${String(id).padStart(3, "0")}`,
  }
}

/** A new player who only has a phone number. */
export async function createPhoneUser(name?: string): Promise<TestUser> {
  const user: TestUser = { ...newUserIds("phone-only"), name, phoneOnly: true }
  await createUsers([user])
  return user
}

/** A new player with a verified email, and a phone number only if `hasPhone`. */
export async function createEmailUser(
  name: string,
  { hasPhone, usesGoogle }: { hasPhone?: boolean; usesGoogle?: boolean } = {},
): Promise<TestUser> {
  const { uid, phoneNumber } = newUserIds("email")
  const user: TestUser = { uid, name, phoneNumber: hasPhone ? phoneNumber : "", usesGoogle }
  await createUsers([user])
  return user
}

/** An account as Firebase has it, for what the tests look at. */
export interface Account {
  localId: string
  email?: string
  emailVerified?: boolean
  displayName?: string
  phoneNumber?: string
  providerUserInfo?: { providerId: string }[]
}

async function adminAuth(method: string, body: Record<string, unknown>): Promise<any> {
  const res: Response = await fetch(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:${method}`,
    { method: "POST", headers: ADMIN, body: JSON.stringify(body) },
  )
  if (!res.ok) throw new Error(`Auth emulator, ${method}: ${res.status}`)
  return res.json()
}

/** The account with this id, or undefined if there is none (any more). */
export async function accountOf(uid: string): Promise<Account | undefined> {
  return (await adminAuth("lookup", { localId: [uid] })).users?.[0]
}

/** The phone account has no email at all: one that isn't verified could give it to a stranger. */
export async function expectNoEmail(user: TestUser): Promise<void> {
  const account: Account | undefined = await accountOf(user.uid)
  expect(account).toMatchObject({ phoneNumber: user.phoneNumber })
  expect(account?.email).toBeUndefined()
}

/** The account with this email, or undefined if there is none. */
export async function accountWithEmail(email: string): Promise<Account | undefined> {
  return (await adminAuth("lookup", { email: [email] })).users?.[0]
}

export async function deleteAccount(uid: string): Promise<void> {
  await adminAuth("delete", { localId: uid })
}

/** Changes a player's account behind the app's back. The app sees it when it's next opened. */
export async function updateUser(user: TestUser, changes: Record<string, unknown>): Promise<void> {
  await adminAuth("update", { localId: user.uid, ...changes })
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
  type: "VERIFY_EMAIL" | "PASSWORD_RESET" | "VERIFY_AND_CHANGE_EMAIL",
): Promise<string | undefined> {
  const res: Response = await fetch(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/oobCodes`)
  const { oobCodes } = (await res.json()) as {
    oobCodes: { email: string; requestType: string; oobLink: string }[]
  }
  return oobCodes.filter((c) => c.email === email && c.requestType === type).at(-1)?.oobLink
}

/**
 * Opens the last verification link sent to this address, once it is there. To change an email, the
 * auth emulator lists the link under the current one.
 */
export async function openVerificationLink(
  email: string,
  type: "VERIFY_EMAIL" | "VERIFY_AND_CHANGE_EMAIL" = "VERIFY_EMAIL",
): Promise<void> {
  let link: string | undefined
  await until(async () => {
    link = await latestEmailLink(email, type)
    return link !== undefined
  }, "the verification email")
  const res: Response = await fetch(link as string)
  if (!res.ok) throw new Error(`Opening a verification link: ${res.status}`)
}

/** Comes back to the app from somewhere else, like the player's emails. */
export async function comeBack(page: Page): Promise<void> {
  await page.evaluate(() => window.dispatchEvent(new Event("focus")))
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

/** What opens the phone form, at the bottom of the login page. */
export const phoneLink: (page: Page) => Locator = (page) =>
  page.getByRole("button", { name: "Sign in with your phone number instead", exact: true })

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
  await phoneLink(page).click()
  const sendButton: Locator = playfulButton(page, "Send OTP")
  await page.locator('input[type="tel"]').fill(user.phoneNumber)
  await expect(sendButton).toBeEnabled()
  return sendSmsCode(page, user)
}

/** Taps a button that opens a Google window: the auth emulator has a stand-in for it. */
export async function openGoogle(
  page: Page,
  label: string = "Continue with Google",
): Promise<Page> {
  const button: Locator = playfulButton(page, label)
  await expect(button).toBeEnabled()
  const popup: Promise<Page> = page.waitForEvent("popup")
  await button.click()
  return popup
}

/** Chooses a Google account that a test player already uses. */
export async function chooseGoogleAccount(googleWindow: Page, email: string): Promise<void> {
  const account: Locator = googleWindow.locator("li", { hasText: email })
  await expect(async () => {
    // Does nothing before the window has loaded its scripts
    if (!googleWindow.isClosed()) await account.click({ timeout: 1000 })
    expect(googleWindow.isClosed()).toBe(true)
  }).toPass()
}

/** Chooses a Google account that nobody has used yet. */
export async function useNewGoogleAccount(
  googleWindow: Page,
  email: string,
  name: string = "Someone Else",
): Promise<void> {
  const emailField: Locator = googleWindow.locator("#email-input")
  await expect(async () => {
    // Does nothing before the window has loaded its scripts
    await googleWindow.getByText("Add new account").click({ timeout: 1000 })
    await expect(emailField).toBeVisible({ timeout: 1000 })
  }).toPass()
  await emailField.fill(email)
  await googleWindow.locator("#display-name-input").fill(name)
  await googleWindow.locator("#sign-in").click()
}

/*
 * What the two looks show in different ways. The tests say what a player does, and look for it here.
 */

/** The board's "Game info" button: in the old look, the page also has a hidden one. */
export const gameInfo: (page: Page) => Locator = (page) =>
  page.getByRole("button", { name: "Game info" })

/**
 * Where the President picks a player, or where the others read that they do, by what it says: a
 * window over the board, or in the new look a bar next to it, which can't be minimized.
 */
export const pickingPlace: (page: Page, text: string) => Locator = (page, text) =>
  isNewLook
    ? page.getByRole("region", { name: text })
    : page.locator(".z-max").filter({ hasText: text })

/** A player to pick, there. */
export const playerToPick: (within: Locator, name: string) => Locator = (within, name) =>
  within.getByRole(isNewLook ? "radio" : "button", { name })

/** What the President is asked before an investigation. */
export const INVESTIGATE: string = isNewLook
  ? "Investigate a player"
  : "Investigate a player's loyalty"

/** The ballot to pick before pressing "Vote". */
export const ballotToPick: (page: Page, ballot: "ja" | "nein") => Locator = (page, ballot) =>
  isNewLook
    ? page.getByRole("button", { name: ballot === "ja" ? "Ja" : "Nein", exact: true })
    : page.locator(`button:has(.bg-card-ballot-${ballot})`)

/** The players' ballots, by the side they show. In the new look, without the two to pick from. */
export const shownBallots: (page: Page, side: "ja" | "nein" | "back") => Locator = (page, side) =>
  isNewLook
    ? ballotsIn(page.getByRole("region", { name: "Election" }).locator(".seat"), side)
    : page.locator(`[data-ballot="${side}"]`)

/** The new look's ballots in a part of the page. They have two sides, and the hidden one doesn't count. */
export const ballotsIn: (within: Locator, side: "ja" | "nein" | "back") => Locator = (
  within,
  side,
) =>
  within
    .locator('.turning > [aria-hidden="false"]')
    .getByLabel({ ja: "Ja", nein: "Nein", back: "Ballot, face down" }[side], { exact: true })

/** The players shown as executed. The new look has a label on them. */
export const executedPlayers: (page: Page) => Locator = (page) =>
  isNewLook
    ? page.getByRole("listitem").filter({ has: page.getByText("executed") })
    : page.locator(".opacity-30:visible")

/** What every waiting room says: "Waiting for others to join...", or the name of who can start the game. */
export const waitingRoomText: (page: Page) => Locator = (page) =>
  page.getByText(/^Waiting for .+\.\.\.$/)

/** What Game history says to a player who has no games. */
export const NO_GAMES: string = isNewLook ? "No games yet" : "You haven't played any games yet."

/** On a computer, the new look has the lines of the menu at the top, and the account's under a button. */
export const hasMenuBar: (page: Page) => boolean = (page) =>
  isNewLook && (page.viewportSize()?.width ?? 0) >= 900

/** Shows every line of the home page's menu, for a signed-in player. */
export async function openMenu(page: Page): Promise<void> {
  await playfulButton(page, hasMenuBar(page) ? "My account" : "Menu").click()
}

/** What the page about the player's email, phone number and Google account is called. */
export const ACCOUNT_PAGE: string = isNewLook ? "Account settings" : "My account"

/** Goes from the home page to the page about the account. */
export async function openAccount(page: Page): Promise<void> {
  await openMenu(page)
  await playfulButton(page, ACCOUNT_PAGE).click()
}

/** Goes from the home page to the player's profile, which only the new look has. */
export async function openProfile(page: Page): Promise<void> {
  await openMenu(page)
  await playfulButton(page, "My profile").click()
}

/** The home menu's line that turns streamer mode on and off. */
export const streamerMode: (page: Page, state: "on" | "off") => Locator = (page, state) =>
  isNewLook
    ? page.getByRole("switch", { name: /^Streamer mode/, checked: state === "on" })
    : page.getByRole("button", { name: `Streamer mode: ${state}` })

/** The player's nickname on the home page: the old look has it in the field that changes it. */
export const homeNickname: (page: Page) => Locator = (page) =>
  page.locator(isNewLook ? ".wins .nick" : "#nickname")

export async function expectNickname(page: Page, name: string): Promise<void> {
  // Its box only falls once the app has opened, which can take a slow computer 5 seconds
  if (isNewLook) await expect(homeNickname(page)).toHaveText(name, { timeout: 15_000 })
  else await expect(homeNickname(page)).toHaveValue(name)
}

/** The field that changes the nickname. In the new look, a window over My profile has it. */
export async function openNickname(page: Page): Promise<Locator> {
  if (!isNewLook) return homeNickname(page)
  if (new URL(page.url()).pathname !== "/profile") await openProfile(page)
  await playfulButton(page, "Edit your nickname").click()
  return page.locator("#edit-nickname")
}

/** The button beside the field that changes the nickname. */
export const saveNickname: (page: Page) => Locator = (page) =>
  page.getByRole("button", { name: isNewLook ? "Save" : "Save nickname" })

/** What the page about the account says of the player's email, phone or Google account. */
export const accountLine: (
  page: Page,
  label: "Email" | "Phone" | "Google",
  value?: string,
) => Locator = (page, label, value = "") =>
  isNewLook
    ? page
        .locator("dl > div")
        .filter({ hasText: new RegExp(`^${label}`) })
        .filter({ hasText: value })
    : page.getByText(`${label}: ${value}`.trimEnd())

/** What streamer mode shows instead of an email or a phone number. */
export const DOTS: string = "••••••••"

/** What went wrong. Not the new look's warning about Hitler, which stays over the board. */
export const problem: (page: Page) => Locator = (page) =>
  page.getByRole("alert").filter({ hasNotText: "Fascists win if Hitler is elected" })

/** The title of an account screen. */
export const screen: (page: Page, title: string) => Locator = (page, title) =>
  page.getByRole("heading", { level: 1, name: title, exact: true })

/** Says that the new email is theirs: the app asks before it goes to the player's account. */
export async function confirmEmail(page: Page, email: string): Promise<void> {
  await screen(page, "Is this your email?").waitFor()
  await expect(page.getByText(email, { exact: true })).toBeVisible()
  await playfulButton(page, "Yes, it's mine").click()
}

/** Fills in "Add your email", and continues. */
export async function typeEmail(
  page: Page,
  email: string,
  password: string = PASSWORD,
): Promise<void> {
  await page.getByLabel("Email", { exact: true }).fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await playfulButton(page, "Continue").click()
}

/** Firebase's answer when it refuses, in its own shape. */
export function authError(message: string): Parameters<Route["fulfill"]>[0] {
  return { status: 400, json: { error: { code: 400, message } } }
}

/**
 * As the real Firebase does, and not its emulator: an email can't be added to an account that exists,
 * nor really taken off one. Only the API can (see docs/testing.md).
 */
async function refuseToMoveEmails(context: BrowserContext): Promise<void> {
  await context.route("**/accounts:signUp*", (route: Route) =>
    route.request().postDataJSON()?.idToken === undefined
      ? route.fallback()
      : route.fulfill(
          authError("OPERATION_NOT_ALLOWED : Please verify the new email before changing email."),
        ),
  )
  await context.route("**/accounts:update*", (route: Route) =>
    route.request().postDataJSON()?.deleteProvider?.includes("password")
      ? route.fulfill(authError("The real Firebase would leave the email on the account"))
      : route.fallback(),
  )
}

/** Signs in through the login page, reading the SMS code from the auth emulator. */
export async function signIn(page: Page, user: TestUser, path?: string): Promise<void> {
  await refuseToMoveEmails(page.context())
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
 * all of its title and of its button "Back", or "Close" for a window, at the top, and all of what is last at the bottom, with
 * nothing over them.
 *
 * @param last what is last on the screen. Without it, that is the last button or text of its box, and
 *   the screen must have one of these buttons.
 */
export async function expectFitsSmallPhones(page: Page, last?: Locator): Promise<void> {
  const initialSize: { width: number; height: number } | null = page.viewportSize()
  // Nothing scrolls under the loading screen
  await expect(page.locator("html.opening")).toHaveCount(0)
  // In the new look, Account settings stays behind its other steps on a phone: the last ones are on top
  const title: Locator = page.getByRole("heading", { level: 1 }).last()
  const back: Locator = playfulButton(page, "Back").or(playfulButton(page, "Close")).last()
  const shownLast: Locator =
    last ??
    page
      .locator(':is(form, .changes) :is(button:not([aria-label="Close"], [aria-label="Back"]), p)')
      .last()
  for (const size of SMALL_SCREENS) {
    await page.setViewportSize(size)
    await page.mouse.move(size.width / 2, size.height / 2)
    // Scrolled with the wheel: a click would also scroll places that players can't
    await page.mouse.wheel(0, -5000)
    await expect(title).toBeInViewport({ ratio: 1 })
    if (last === undefined || (await back.count()) > 0) {
      await expect(back).toBeInViewport({ ratio: 1 })
      await back.click({ trial: true })
    }
    await page.mouse.wheel(0, 5000)
    await expect(shownLast).toBeInViewport({ ratio: 1 })
    if (await shownLast.isEnabled()) await shownLast.click({ trial: true })
  }
  if (initialSize !== null) await page.setViewportSize(initialSize)
  // The page hears of its new size in its next frame, and may then show other buttons
  await page.evaluate(() => new Promise((seen) => requestAnimationFrame(() => setTimeout(seen))))
}

/** Makes `code` the player's current game, like joining or rejoining it, and opens `path`. */
/** Resolves once the app is open and everything is in its place, to measure where things are. */
export async function atRest(page: Page): Promise<void> {
  // The first page of all waits for the test server, which has everything to prepare
  await expect(page.locator("html.opening, .loading-screen")).toHaveCount(0, { timeout: 20_000 })
  await page.evaluate(async () => {
    const moves: Animation[] = document
      .getAnimations()
      // Not those that never end
      .filter((move) => move.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.allSettled(moves.map((move) => move.finished))
  })
}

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

/** The player's statistics, and the records of those they played with, by id. None unless given. */
export async function setStats(
  stats: PlayerStats.Stats,
  records: Record<string, PlayerStats.PlayerRecord> = {},
): Promise<void> {
  await fetch(`${FAKE_API}/__stats`, { method: "POST", body: JSON.stringify({ stats, records }) })
}

/** The games of two accounts to merge: /previewMerge answers from them. None unless given. */
export async function setMergePreview(preview: Partial<MergeGames>): Promise<void> {
  await fetch(`${FAKE_API}/__mergePreview`, { method: "POST", body: JSON.stringify(preview) })
}

/** The board in words (see boardText), which the page only has for screen readers. */
export const board: (page: Page) => Locator = (page) => page.locator("[data-rev]")

export async function setPublicGames(games: unknown[]): Promise<void> {
  await fetch(`${FAKE_API}/__publicGames`, { method: "POST", body: JSON.stringify(games) })
}

export const reconnectBanner: (page: Page) => Locator = (page) =>
  page.getByRole("status").filter({ hasText: isNewLook ? /reconnecting/i : "to reconnect" })

/** The game waits for this player. In the new look, the bar shows who it is above "Reconnecting…". */
export async function expectReconnecting(page: Page, name: string): Promise<void> {
  const text: string | RegExp = isNewLook
    ? new RegExp(`^\\s*(Reconnecting…|${name} is reconnecting)\\s*$`)
    : `Waiting for ${name} to reconnect…`
  await expect(reconnectBanner(page)).toHaveText(text, { timeout: 20_000 })
  if ((await reconnectBanner(page).textContent())?.trim() === "Reconnecting…") {
    await expect(page.locator(".picking h2")).toHaveText(name)
  }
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

  const isPlaying: boolean = !["waiting", "settingUp", "gameEnded"].includes(game.status)
  const isLegislating: boolean = [
    "legislativeSession_presidentDiscardingPolicy",
    "legislativeSession_chancellorDiscardingPolicy",
    "legislativeSession_chancellorSeekingVeto",
  ].includes(game.subStatus)
  const canReact: boolean =
    viewer !== undefined && isPlaying && !(isLegislating && (isPresident || isChancellor))

  return {
    schema: 1,
    key: game.key,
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
    canReact: canReact ? (viewer.isExecuted ? "executed" : "all") : undefined,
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

/** Who won, on the end screen. The new look also says "Fascists won the game" under the boards. */
export const endScreen: (page: Page) => Locator = (page) =>
  isNewLook
    ? page.getByRole("heading", { name: /^(Liberals|Fascists) win$/ })
    : page.getByText("won the game", { exact: true })
