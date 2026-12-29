import { type Browser, expect, type Locator, type Page } from "@playwright/test"

import {
  createUsers,
  isNewLook,
  pinBoxes,
  PROJECT_ID,
  rawDb,
  signIn,
  type TestUser,
  until,
} from "../e2e/helpers"

import { findLeaks, type PlayerSecret, recordTraffic, type Traffic } from "./secrets"

export type Policy = "liberal" | "fascist"

type SubStatus =
  | "election_presidentChoosingChancellor"
  | "election_voting"
  | "election_votingEnded"
  | "legislativeSession_presidentDiscardingPolicy"
  | "legislativeSession_chancellorDiscardingPolicy"
  | "legislativeSession_chancellorSeekingVeto"
  | "legislativeSession_sessionEndedWithVeto"
  | "presidentialPower_policyPeek"
  | "presidentialPower_investigateLoyalty"
  | "presidentialPower_callSpecialElection"
  | "presidentialPower_execution"

/** What a screen shows of the game to everyone: the board in words, and what's on each player. */
interface Shown {
  phase: string
  board: string
  /** The names around the table. In the new look, a phone doesn't show its own player there. */
  players: string[]
  /** President, Chancellor, and who was in the last government, by player name. */
  placards: Record<string, string>
  /** "ja", "nein", or "back" while the vote is open, by player name. */
  ballots: Record<string, string>
  /** "true" for each executed player, by player name. */
  executed: Record<string, string>
}

interface Seat extends TestUser {
  name: string
  page: Page
  isPhone: boolean
  traffic: Traffic
}

const NAMES: string[] = ["ada", "ben", "cleo", "dino", "ezra", "flo", "gus"]
// The old look keeps a smaller window: GitHub's runners draw its 3D board without a graphics card
const DESKTOP: { width: number; height: number } = isNewLook
  ? { width: 1440, height: 900 }
  : { width: 1280, height: 720 }
const PHONE: { width: number; height: number } = isNewLook
  ? { width: 390, height: 645 }
  : { width: 375, height: 667 }

/**
 * Somebody holds or looks at policies: the President discards, the Chancellor does, then maybe a
 * veto, or the President peeks at the next ones.
 */
const HAND_PHASES: string[] = [
  "legislativeSession_presidentDiscardingPolicy",
  "legislativeSession_chancellorDiscardingPolicy",
  "legislativeSession_chancellorSeekingVeto",
  "presidentialPower_policyPeek",
]

// How long a move, or the pause after it, may take to show. Only reached when something is wrong:
// it leaves plenty of room for a slow machine and a cold server
const SLOW_MS: number = 90_000

/**
 * Plays a game through the screens, with a browser for each player. It reads the server's own copy
 * of the game, which no player can, to know whose turn it is and to compare every screen with it.
 */
export class FullGame {
  /** The first revision every screen was on the board for. */
  private firstRev: number = 0
  private createdAt: number = 0

  private constructor(private readonly code: string, private readonly seats: Seat[]) {}

  /**
   * Signs the players up, creates a game, has them all join it and starts it.
   *
   * @param group the players' accounts: two games played at the same time need different ones.
   */
  static async start(browser: Browser, playerCount: number, group: number): Promise<FullGame> {
    const users: (TestUser & { name: string })[] = NAMES.slice(0, playerCount).map((name, i) => ({
      uid: `group${group}-${name}`,
      name,
      phoneNumber: `+1555${1_000_000 + group * 100 + i}`,
    }))
    await createUsers(users)

    const seats: Seat[] = await Promise.all(
      users.map(async (user, i) => {
        // Both layouts of the app are played at the same table
        const isPhone: boolean = i % 2 === 1
        const viewport: typeof PHONE = isPhone ? PHONE : DESKTOP
        const page: Page = await (await browser.newContext({ viewport })).newPage()
        await page.addInitScript(recordShownRevisions, { ownName: user.name, isNewLook })
        const traffic: Traffic = recordTraffic(page)
        await signIn(page, user)
        return { ...user, page, isPhone, traffic }
      }),
    )

    const [owner, ...others] = seats
    await owner.page.goto("/createGame")
    await owner.page.waitForURL("/waitingRoom")
    let code: string = ""
    await until(async () => {
      code = await (isNewLook
        ? owner.page.getByRole("img", { name: /^\d{6}$/ })
        : pinBoxes(owner.page)
      ).evaluateAll((boxes) =>
        boxes
          .map((box) => (box as HTMLInputElement).value ?? box.getAttribute("aria-label"))
          .join(""),
      )
      return /^\d{6}$/.test(code)
    }, "the game's code")

    await Promise.all(
      others.map(async ({ page }) => {
        await page.goto("/joinGame")
        await pinBoxes(page).first().click()
        await page.keyboard.type(code)
        await button(page, "Join").first().click()
        await page.waitForURL("/waitingRoom")
      }),
    )

    // The long intro lasts 37 seconds. The short one starts and ends in the same way
    await owner.page.getByText("Skip long intro").locator("visible=true").click()
    await button(owner.page, "Start game").click()

    const game: FullGame = new FullGame(code, seats)
    await game.expectRulesApply()
    await game.waitFor("election_presidentChoosingChancellor")
    await Promise.all(seats.map(({ page }) => page.waitForURL("/gameplay", { timeout: SLOW_MS })))
    game.firstRev = (await game.expectSameScreens()).rev
    return game
  }

  /**
   * After the end: the result is still there when the page is opened again, and all the players who
   * ask for the next game at the same time get the same lobby.
   */
  async playAgain(winners: "Liberals" | "Fascists"): Promise<void> {
    const [{ page: first }] = this.seats
    await first.reload()
    await expect(
      windowWith(first, isNewLook ? `${winners} win` : "won the game"),
      "the end screen after a reload",
    ).toContainText(winners, { timeout: SLOW_MS })

    await Promise.all(this.seats.map(({ page }) => button(page, "Play again").click()))
    await Promise.all(
      this.seats.map(({ page }) => page.waitForURL("/waitingRoom", { timeout: SLOW_MS })),
    )
    const codes: (string | null)[] = await Promise.all(
      this.seats.map(({ page }) => page.evaluate(() => localStorage.getItem("gameCode"))),
    )
    expect(new Set(codes).size, "the number of next lobbies").toBe(1)
    const lobby: any = await rawDb("GET", `ongoingGames/${codes[0]}`)
    expect(playersOf(lobby)).toHaveLength(this.seats.length)
    expect(codes[0]).not.toBe(this.code)
  }

  /** Closes the players' browsers. */
  async close(): Promise<void> {
    await Promise.all(this.seats.map(({ page }) => page.context().close()))
  }

  // ---- What the test may look at ----

  /** The board on the server: also what every screen showed the last time they were compared. */
  async board(): Promise<{ liberal: number; fascist: number; failedGovernments: number }> {
    const game: any = await this.read()
    return { ...boardOf(game), failedGovernments: game.electionTracker ?? 0 }
  }

  /**
   * The game is over: every screen says who won and why, and, from the first election to here,
   * every screen showed every revision of the game, the same way.
   */
  async expectEnding(winners: "Liberals" | "Fascists", reason: string): Promise<void> {
    await this.waitFor(`gameEnded_${winners === "Liberals" ? "liberal" : "fascist"}`)
    const { rev: lastRev }: any = await this.expectSameScreens()

    for (const { page, name } of this.seats) {
      const ending: Locator = windowWith(page, isNewLook ? `${winners} win` : "won the game")
      await expect(ending, `${name}'s end screen`).toContainText(winners)
      await expect(ending, `${name}'s end screen`).toContainText(reason)
    }
    this.expectNoServerError()

    const [first, ...others] = await Promise.all(
      this.seats.map(async ({ page, name }) => ({ name, shown: await shownRevisions(page) })),
    )
    for (let rev: number = this.firstRev; rev <= lastRev; rev++) {
      expect(first.shown[rev], `${first.name}'s screen skipped revision ${rev}`).toBeDefined()
      for (const { name, shown } of others) {
        expect(shown[rev], `${name}'s screen skipped revision ${rev}`).toBeDefined()
        const common: string[] = shown[rev].players.filter((player) =>
          first.shown[rev].players.includes(player),
        )
        // In the new look, while there are cards in the bar, the screens only say who is playing
        if (isNewLook && (hasCardsInBar(shown[rev]) || hasCardsInBar(first.shown[rev]))) continue
        // Each of two phones leaves out its own player
        expect(
          common.length,
          `the players that both show at revision ${rev}`,
        ).toBeGreaterThanOrEqual(this.seats.length - 2)
        expect(
          forEveryone(shown[rev], common),
          `revision ${rev} on ${name}'s screen, compared with ${first.name}'s`,
        ).toEqual(forEveryone(first.shown[rev], common))
      }
    }
  }

  // ---- Elections ----

  /**
   * An election that only its President votes for.
   *
   * @param nextPolicies what to put on top of the draw pile before the last ballot.
   */
  async failElection(nextPolicies: Policy[] = []): Promise<void> {
    const game: any = await this.waitFor("election_presidentChoosingChancellor")
    const president: string = game.currentSession.presidentId
    await this.nominate(this.eligible(game)[0])
    await this.stackDrawPile(nextPolicies)
    const result: any = await this.vote((playerId) => playerId === president)
    expect(result.currentSession.hasSucceeded).toBe(false)
  }

  /**
   * Elects a government that draws these policies, up to the President's choice. Never with Hitler
   * as Chancellor: that could end the game. When nobody else may be nominated, that election fails
   * and the next President tries.
   *
   * @param hitlerMayPreside false to keep Hitler eligible: the last elected President isn't, with
   *   more than 5 players alive.
   */
  async electGovernment(policies: Policy[], hitlerMayPreside: boolean = true): Promise<void> {
    for (;;) {
      const game: any = await this.waitFor("election_presidentChoosingChancellor")
      const hitlerId: string = playersOf(game).find((player) => player.role === "hitler").id
      const chancellor: string | undefined = this.eligible(game).find((id) => id !== hitlerId)
      const mayPreside: boolean = hitlerMayPreside || game.currentSession.presidentId !== hitlerId
      if (chancellor !== undefined && mayPreside) {
        await this.nominate(chancellor)
        await this.stackDrawPile(policies)
        // One against, so that the ballots aren't all the same
        await this.vote((playerId) => playerId !== chancellor)
        await this.waitFor("legislativeSession_presidentDiscardingPolicy")
        await this.expectSameScreens()
        return
      }
      await this.failElection()
    }
  }

  /** Elects Hitler as Chancellor, which ends the game once 3 fascist policies are enacted. */
  async electHitler(): Promise<void> {
    const game: any = await this.waitFor("election_presidentChoosingChancellor")
    await this.nominate(playersOf(game).find((player) => player.role === "hitler").id)
    await this.vote(() => true)
  }

  // ---- Legislative sessions ----

  /** Elects a government, which enacts this policy. */
  async enact(policy: Policy, hitlerMayPreside?: boolean): Promise<void> {
    const other: Policy = policy === "liberal" ? "fascist" : "liberal"
    const drawn: Policy[] =
      policy === "fascist" ? ["fascist", other, "fascist"] : [other, "liberal", other]
    await this.electGovernment(drawn, hitlerMayPreside)
    await this.discardAsPresident(other)
    await this.discardAsChancellor("fascist")
  }

  async discardAsPresident(policy: Policy): Promise<void> {
    const { currentSession }: any = await this.read()
    await this.discard(currentSession.presidentId, policy)
    await this.waitFor("legislativeSession_chancellorDiscardingPolicy")
    await this.expectSameScreens()
  }

  /** The Chancellor discards one of their two policies, which enacts the other one. */
  async discardAsChancellor(policy: Policy): Promise<void> {
    const before: any = await this.read()
    await this.discard(before.currentSession.chancellorId, policy)
    await this.waitForChange(before)
    await this.expectSameScreens()
  }

  async askForVeto(): Promise<void> {
    const { currentSession }: any = await this.read()
    await button(this.pageOf(currentSession.chancellorId), "Ask for Veto").click()
    await this.waitFor("legislativeSession_chancellorSeekingVeto")
    await this.expectSameScreens()
  }

  async refuseVeto(): Promise<void> {
    await this.answerVeto("Reject", "legislativeSession_chancellorDiscardingPolicy")
  }

  async acceptVeto(): Promise<void> {
    await this.answerVeto("Accept veto", "legislativeSession_sessionEndedWithVeto")
  }

  private async answerVeto(label: string, next: SubStatus): Promise<void> {
    const { currentSession }: any = await this.read()
    await button(this.pageOf(currentSession.presidentId), label).click()
    await this.waitFor(next)
    await this.expectSameScreens()
  }

  // ---- Presidential powers ----

  /** The President sees the next 3 policies, which only their screen shows, and closes them. */
  async peek(): Promise<void> {
    // The President's app asks for the cards by itself
    const game: any = await this.waitFor("presidentialPower_policyPeek", "consumed")
    await this.expectSameScreens()
    const next: string[] = game.policies.drawPile.split(",").slice(0, 3)
    for (const { uid, name, page } of this.seats) {
      await expect
        .poll(() => peekedCards(page), { message: `the cards on ${name}'s screen` })
        .toEqual(uid === game.currentSession.presidentId ? next : ["hidden", "hidden", "hidden"])
    }
    await this.closePower(game)
  }

  /** The President investigates a player: only the two of them see the membership card. */
  async investigate(): Promise<void> {
    const before: any = await this.waitFor("presidentialPower_investigateLoyalty")
    const { presidentId } = before.currentSession
    const target: any = playersOf(before).find((player) => player.id !== presidentId)
    await this.choosePlayer(
      isNewLook ? "Investigate a player" : "Investigate a player's loyalty",
      target,
      "Investigate",
    )

    const game: any = await this.waitFor("presidentialPower_investigateLoyalty", "consumed")
    await this.expectSameScreens()
    const team: string = target.role === "liberal" ? "liberal" : "fascist"
    for (const { uid, name, page } of this.seats) {
      const seen: string = uid === presidentId || uid === target.id ? team : "backcover"
      const card: Locator = isNewLook
        ? page.getByRole("img", { name: MEMBERSHIP_CARDS[seen] })
        : windowWith(page, "membership").locator(`.bg-card-membership-${seen}`)
      await expect(card, `the membership card on ${name}'s screen`).toBeVisible()
    }
    await this.closePower(game)
  }

  /** The President chooses the next one: not Hitler, who couldn't be their own Chancellor. */
  async callSpecialElection(): Promise<void> {
    const game: any = await this.waitFor("presidentialPower_callSpecialElection")
    const target: any = playersOf(game).find(
      (player) => player.id !== game.currentSession.presidentId && player.role !== "hitler",
    )
    await this.choosePlayer("Choose the next President", target, "Designate")
    await this.waitFor("presidentialPower_callSpecialElection", "done")
    await this.expectSameScreens()

    const next: any = await this.waitFor("election_presidentChoosingChancellor")
    const president: any = playersOf(next).find(({ id }) => id === next.currentSession.presidentId)
    expect(president.name, "the President of the special election").toBe(target.name)
    await this.expectSameScreens()
  }

  /** The President executes a liberal: executing Hitler would end the game. */
  async execute(): Promise<void> {
    const game: any = await this.waitFor("presidentialPower_execution")
    const target: any = playersOf(game).find(
      (player) =>
        player.id !== game.currentSession.presidentId &&
        player.role === "liberal" &&
        player.isExecuted !== true,
    )
    await this.choosePlayer("Execute a player", target, "Execute")
    await this.waitFor("presidentialPower_execution", "done")
    if (isNewLook) await button(this.pageOf(target.id), "Keep watching").click()
    await this.expectSameScreens()
  }

  // ---- Moves, through the screens ----

  private async nominate(chancellorId: string): Promise<void> {
    const chancellor: any = playersOf(await this.read()).find(({ id }) => id === chancellorId)
    await this.expectSameScreens()
    await this.choosePlayer("Choose your Chancellor", chancellor, "Nominate")
    await this.waitFor("election_voting")
    await this.expectSameScreens()
  }

  /**
   * Every living player votes. They all do at the same time, except the last one.
   *
   * @returns the game right after the last ballot: the next phase may have started since.
   */
  private async vote(isJa: (playerId: string) => boolean): Promise<any> {
    const alive: Seat[] = this.alive(await this.read())
    const cast: (seat: Seat) => Promise<void> = async ({ uid, page }) => {
      const ballot: Locator = isNewLook
        ? page.getByRole("button", { name: isJa(uid) ? "Ja" : "Nein", exact: true })
        : page.locator(`button:has(.bg-card-ballot-${isJa(uid) ? "ja" : "nein"})`)
      await ballot.click()
      await button(page, "Vote").click()
    }
    await Promise.all(alive.slice(0, -1).map(cast))
    // The vote is still open: the others' ballots show their back, and what they say isn't sent
    await until(
      async () =>
        Object.keys((await this.read()).currentSession.votes ?? {}).length === alive.length - 1,
      "every vote but one",
      SLOW_MS,
    )
    await this.expectSameScreens()

    const before: any = await this.read()
    await cast(alive[alive.length - 1])
    await this.waitForChange(before)
    return this.expectSameScreens()
  }

  /**
   * Clicks a card, once the cards are dealt, then "Yes". In the new look, the Chancellor clicks the
   * other one, which they enact.
   */
  private async discard(playerId: string, policy: Policy): Promise<void> {
    const page: Page = this.pageOf(playerId)
    const { currentSession }: any = await this.read()
    if (isNewLook && playerId === currentSession.chancellorId) {
      const [first, second]: Policy[] = currentSession.chancellorPolicies.split(",")
      const enacted: Policy = first === policy ? second : first
      const kept: Locator = page.getByRole("button", {
        name: new RegExp(`^Enact the .*, a ${enacted} policy$`),
      })
      await expect(kept.first()).toBeEnabled({ timeout: SLOW_MS })
      await kept.first().click()
      await button(page, "Enact").click()
      return
    }
    const cards: Locator = page.getByRole("button", { name: /^Discard the / })
    // The cards can't be clicked before their captions show
    await expect(cards.first()).toBeEnabled({ timeout: SLOW_MS })
    await cards
      .and(page.getByRole("button", { name: `a ${policy} policy` }))
      .first()
      .click()
    await button(page, isNewLook ? "Discard" : "Yes").click()
  }

  /** The President picks a player, in the bar of the new look or in a window, and confirms. */
  private async choosePlayer(title: string, target: any, confirm: string): Promise<void> {
    const { currentSession }: any = await this.read()
    const page: Page = this.pageOf(currentSession.presidentId)
    const choice: Locator = isNewLook
      ? page.getByRole("region", { name: title })
      : windowWith(page, title)
    await choice
      .getByRole(isNewLook ? "radio" : "button")
      .filter({ hasText: target.name })
      .click()
    await button(choice, confirm).click()
  }

  /** The President closes the result of a power. */
  private async closePower(game: any): Promise<void> {
    const isPeek: boolean = game.subStatus === "presidentialPower_policyPeek"
    const label: string = !isNewLook ? "Done" : isPeek ? "Put them back" : "I got it"
    await button(this.pageOf(game.currentSession.presidentId), label).click()
    await this.waitFor(game.subStatus, "done")
    await this.expectSameScreens()
  }

  // ---- The server's side ----

  /** The game as it is now. The server archives it as soon as it ends. */
  private async read(): Promise<any> {
    const game: any = await rawDb("GET", `ongoingGames/${this.code}`)
    if (game === null) return rawDb("GET", `archivedGames/${this.createdAt}-${this.code}`)
    this.createdAt = game.createdAt
    return game
  }

  /**
   * Waits for the game to reach a phase, through a pause if there is one: the players' apps move the
   * game on by themselves when it ends.
   *
   * @param power how far the presidential power is, if the phase is one.
   */
  private async waitFor(
    subStatus: SubStatus | "gameEnded_liberal" | "gameEnded_fascist",
    power?: "consumed" | "done",
  ): Promise<any> {
    let game: any
    await until(
      async () => {
        game = await this.read()
        return game.subStatus === subStatus && game.presidentialPower === power
      },
      `the phase ${subStatus} ${power ?? ""}`,
      SLOW_MS,
    )
    return game
  }

  /** Waits for the server to take the move that was just made. */
  private waitForChange(before: any): Promise<void> {
    return until(
      async () => (await this.read()).rev > before.rev,
      `the game to move on from ${before.subStatus}`,
      SLOW_MS,
    )
  }

  /**
   * Moves these policies to the top of the draw pile. Only while a vote is open: a move of the
   * vote never touches the pile, so this can't undo or be undone by the server's own writes.
   */
  private async stackDrawPile(policies: Policy[]): Promise<void> {
    if (policies.length === 0) return
    const path: string = `ongoingGames/${this.code}/policies/drawPile`
    const pile: string[] = (await rawDb("GET", path)).split(",")
    for (const policy of policies) {
      const index: number = pile.indexOf(policy)
      if (index === -1) throw new Error(`The test needs a ${policy} policy, but none is left`)
      pile.splice(index, 1)
    }
    await rawDb("PUT", path, [...policies, ...pile].join(","))
  }

  /** Who may be nominated: the same rules as the server's, whose list isn't in the database. */
  private eligible(game: any): string[] {
    const alive: Seat[] = this.alive(game)
    return alive
      .map(({ uid }) => uid)
      .filter(
        (id) =>
          id !== game.currentSession.presidentId &&
          id !== game.lastSuccessfulChancellorId &&
          !(alive.length > 5 && id === game.lastSuccessfulPresidentId),
      )
  }

  private alive(game: any): Seat[] {
    const executed: string[] = playersOf(game)
      .filter((player) => player.isExecuted === true)
      .map((player) => player.id)
    return this.seats.filter(({ uid }) => !executed.includes(uid))
  }

  private pageOf(playerId: string): Page {
    return (this.seats.find(({ uid }) => uid === playerId) as Seat).page
  }

  // ---- The checks ----

  /**
   * Compares every screen with the server's copy of the game as it is now, and checks that no
   * player was sent a secret.
   *
   * Each page keeps what it showed at every revision, so this doesn't depend on being faster than
   * the game's pauses: a page that is late has time to catch up, and one that is ahead remembers.
   */
  private async expectSameScreens(): Promise<any> {
    const game: any = await this.read()
    await Promise.all(
      this.seats.map(({ uid, name, page, isPhone }) =>
        expect
          .poll(async () => comparable(game, (await shownRevisions(page))[game.rev]), {
            message: `revision ${game.rev} of the game on ${name}'s screen`,
            timeout: SLOW_MS,
          })
          .toEqual(
            comparable(
              game,
              isNewLook ? expectedInNewLook(game, uid, isPhone) : expectedOnScreen(game, uid),
            ),
          ),
      ),
    )
    this.expectNoLeaks(game)
    return game
  }

  private expectNoLeaks(game: any): void {
    const players: PlayerSecret[] = playersOf(game)
    for (const { uid, name, traffic } of this.seats) {
      const viewer: PlayerSecret = players.find(({ id }) => id === uid) as PlayerSecret
      // Or the recording itself is broken, and finding nothing proves nothing
      const isRecorded: boolean = traffic.database.some((message) => message.includes(`/${uid}`))
      expect(isRecorded, `whether what ${name} received is recorded`).toBe(true)
      expect(findLeaks(viewer, players, traffic), `secrets that ${name} received`).toEqual([])
    }
  }

  /** The app sends a move again when the server fails, so the game goes on: it's only seen here. */
  private expectNoServerError(): void {
    for (const { name, traffic } of this.seats) {
      const areMovesRecorded: boolean = traffic.api.some(({ move }) => move !== undefined)
      expect(areMovesRecorded, `whether the answers to ${name}'s moves are recorded`).toBe(true)
      const errors: string[] = traffic.api
        .filter(({ status }) => status >= 500)
        .map(({ endpoint, move, status }) => `${status} to ${move?.type ?? endpoint}`)
      expect(errors, `the server's errors that ${name}'s app received`).toEqual([])
    }
  }

  /** Without an account, nothing can be read: the database applies the server's rules here too. */
  private async expectRulesApply(): Promise<void> {
    for (const node of ["ongoingGames", "playerViews", "archivedGames", "archivedViews"]) {
      const url: string = `http://127.0.0.1:9000/${node}/${this.code}.json?ns=${PROJECT_ID}-default-rtdb`
      expect((await fetch(url)).status, `reading ${node} without an account`).toBe(401)
    }
  }
}

// ---- Screens ----

/** Some labels are drawn twice, for their outline: "Yes" is then read "Yes Yes". */
function button(within: Page | Locator, label: string): Locator {
  return within.getByRole("button", { name: new RegExp(`^${label}( ${label})?$`) })
}

/** The open window with this text. One that is closing may still be there for a moment. */
function windowWith(page: Page, text: string): Locator {
  return page.locator(".z-max").filter({ hasText: text })
}

function shownRevisions(page: Page): Promise<Record<number, Shown>> {
  return page.evaluate(() => (window as any).shownRevisions)
}

/** What the new look calls the faces of a party membership card. */
const MEMBERSHIP_CARDS: Record<string, string> = {
  liberal: "Party membership: Liberal",
  fascist: "Party membership: Fascist",
  backcover: "Party membership, face down",
}

/** The policy peek's cards from top to bottom, as "liberal", "fascist" or "hidden". */
function peekedCards(page: Page): Promise<string[]> {
  if (isNewLook) {
    return page
      .getByRole("region", { name: "Policies" })
      .getByRole("listitem")
      .getByRole("img", { name: "policy" })
      .evaluateAll((cards) =>
        cards.map((card) => {
          const [side]: string[] = (card.getAttribute("aria-label") ?? "").toLowerCase().split(" ")
          return ["liberal", "fascist"].includes(side) ? side : "hidden"
        }),
      )
  }
  return page
    .locator(".z-max .deck .card")
    .evaluateAll((cards) =>
      cards.map(
        (card) =>
          ["liberal", "fascist"].find((policy) => card.classList.contains(policy)) ?? "hidden",
      ),
    )
}

/**
 * Runs in the page, before the app: keeps what the page shows at each revision of the game. It
 * reads the table itself, not the windows (.z-max), which show some players a second time.
 */
function recordShownRevisions(viewer: { ownName: string; isNewLook: boolean }): void {
  const revisions: Record<string, Shown> = ((window as any).shownRevisions = {})

  function onTable(selector: string): Element[] {
    return [...document.querySelectorAll(selector)].filter(
      // The phone's and the large screen's layouts are both in the old page, one of them hidden
      (el) => el.closest(".z-max") === null && el.getClientRects().length > 0,
    )
  }

  function nameOn(el: Element): string {
    return el.closest("[data-player]")?.querySelector(":scope > span")?.textContent ?? "?"
  }

  function onPlayers(attribute: string): Record<string, string> {
    return Object.fromEntries(
      onTable(`[${attribute}]`).map((el) => [nameOn(el), el.getAttribute(attribute) ?? ""]),
    )
  }

  function readToday(): Omit<Shown, "phase" | "board"> {
    return {
      players: [...new Set(onTable("[data-player]").map(nameOn))].sort(),
      placards: onPlayers("data-placard"),
      ballots: onPlayers("data-ballot"),
      executed: onPlayers("data-executed"),
    }
  }

  /** The new look: the seats or, while the President picks a player, the bar with the others. */
  function readNewLook(): Omit<Shown, "phase" | "board"> {
    const faces: Record<string, string> = { "Ballot, face down": "back", Ja: "ja", Nein: "nein" }
    const players: string[] = []
    const placards: Record<string, string> = {}
    const ballots: Record<string, string> = {}
    const executed: Record<string, string> = {}

    // Cards in the bar: only who is playing, unless it is this player
    const [hand]: Element[] = onTable('[aria-label="Policies"], [aria-label="Membership card"]')
    if (hand !== undefined) {
      const tag: string | null | undefined = hand.querySelector(".seat > .tag")?.textContent
      const actor: string = hand.querySelector("h2")?.textContent?.trim() ?? "?"
      return tag == null
        ? { players, placards, ballots, executed }
        : { players: [actor], placards: { [actor]: tag.toLowerCase() }, ballots, executed }
    }

    // The bar's own seat has no name: the title under it is read below
    for (const seat of onTable(".seat:not(.actor > .seat), .choice")) {
      const name: string = seat.querySelector(".name")?.textContent ?? "?"
      // In an election, a player of the government also sees themselves at the bottom
      if (!players.includes(name)) players.push(name)
      // The tag of the player the President has just picked is only on their own screen
      const tag: string | undefined =
        seat.getAttribute("aria-checked") === "true"
          ? undefined
          : seat.querySelector(".tag")?.textContent?.toLowerCase()
      if (tag === "executed") {
        executed[name] = "true"
      } else if (tag !== undefined) {
        placards[name] = tag
      }
      const ballot: string | null | undefined = seat
        .querySelector('[role="img"][aria-label]')
        ?.getAttribute("aria-label")
      if (ballot != null) ballots[name] = faces[ballot] ?? ballot
    }

    for (const heading of onTable(".picking:not(.election) h2")) {
      const text: string = heading.textContent?.trim() ?? ""
      const president: string = text === "You are the President" ? viewer.ownName : text
      players.push(president)
      placards[president] = "president"
    }

    // A phone shows its own player at the bottom, by their role card
    if (!players.includes(viewer.ownName)) {
      if (onTable('[aria-label^="Secret role"][aria-label$="executed"]').length > 0) {
        executed[viewer.ownName] = "true"
      }
    }
    return { players: players.sort(), placards, ballots, executed }
  }

  /** The new look draws the boards in the page: the pictures have to say the same as the words. */
  function boardIn(words: string, phase: string): string {
    if (!viewer.isNewLook) return words
    const [liberal, fascist]: number[] = ["Liberal", "Fascist"].map(
      (team) => document.querySelectorAll(`button[aria-label^="${team} board"] .board > i`).length,
    )
    const fails: string | null | undefined = document
      .querySelector("[data-fails]")
      ?.getAttribute("data-fails")
    const drawn: string = `Liberal policies ${liberal} of 5, fascist policies ${fascist} of 6, failed governments ${fails} of 3`
    // While the players read that a government failed, the token hasn't moved yet. It does at the end of
    // this pause, and after the third failure it goes back to 0 too
    const isPause: boolean = /votingEnded|sessionEndedWithVeto/.test(phase)
    const policiesOf: (text: string) => string = (text) => text.split(", failed")[0]
    if (isPause && policiesOf(drawn) === policiesOf(words)) return words
    return drawn === words ? words : `${words}, but drawn as: ${drawn}`
  }

  new MutationObserver(() => {
    const board: Element | null = document.querySelector("[data-rev]")
    if (board === null) return
    revisions[board.getAttribute("data-rev") ?? ""] = {
      phase: board.getAttribute("data-phase") ?? "",
      board: boardIn(board.textContent?.trim() ?? "", board.getAttribute("data-phase") ?? ""),
      ...(viewer.isNewLook ? readNewLook() : readToday()),
    }
  }).observe(document, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
  })
}

/** What a player's screen has to show, from the server's copy of the game. */
function expectedOnScreen(game: any, viewerId: string): Shown {
  const nameOf: (id: string) => string = (id) => playersOf(game).find((p) => p.id === id).name
  const { presidentId, chancellorId, votes = {} } = game.currentSession ?? {}
  const { liberal, fascist } = boardOf(game)

  const placards: Record<string, string> = {}
  const lastChancellorId: string | undefined = game.lastSuccessfulChancellorId
  if (lastChancellorId !== undefined) placards[nameOf(lastChancellorId)] = "previous-chancellor"
  if (chancellorId !== undefined) placards[nameOf(chancellorId)] = "chancellor"
  if (presidentId !== undefined) placards[nameOf(presidentId)] = "president"

  const isVoteOpen: boolean = game.subStatus === "election_voting"
  const ballots: Record<string, string> = Object.fromEntries(
    Object.entries(votes).map(([id, ja]) => [
      nameOf(id),
      isVoteOpen && id !== viewerId ? "back" : ja ? "ja" : "nein",
    ]),
  )

  return {
    phase: game.subStatus,
    board: `Liberal policies ${liberal} of 5, fascist policies ${fascist} of 6, failed governments ${
      game.electionTracker ?? 0
    } of 3`,
    players: playersOf(game)
      .map(({ name }) => name)
      .sort(),
    placards,
    ballots,
    executed: Object.fromEntries(
      playersOf(game)
        .filter((player) => player.isExecuted === true)
        .map((player) => [player.name, "true"]),
    ),
  }
}

/**
 * The same in the new look. A phone shows its own player at the bottom, not around the table. While
 * the President picks a player, the others are in a bar that only says who can't be picked.
 */
function expectedInNewLook(game: any, viewerId: string, isPhone: boolean): Shown {
  const shown: Shown = expectedOnScreen(game, viewerId)
  const { presidentId, chancellorId, executedPlayerId } = game.currentSession ?? {}
  const isNominating: boolean = game.subStatus === "election_presidentChoosingChancellor"
  const isPicking: boolean =
    isNominating ||
    (game.subStatus === "presidentialPower_execution" && executedPlayerId === undefined) ||
    (["presidentialPower_investigateLoyalty", "presidentialPower_callSpecialElection"].includes(
      game.subStatus,
    ) &&
      game.presidentialPower === undefined)

  // One tag for the whole last government: those who can't be nominated because of it. With 5
  // players alive or less, the last President can be
  const alive: any[] = playersOf(game).filter((player) => player.isExecuted !== true)
  const placards: Record<string, string> = {}
  for (const { id, name } of alive) {
    if (id === presidentId) placards[name] = "president"
    else if (isPicking && !isNominating) continue
    else if (id === chancellorId) placards[name] = "chancellor"
    else if (
      id === game.lastSuccessfulChancellorId ||
      (alive.length > 5 && id === game.lastSuccessfulPresidentId)
    ) {
      placards[name] = "last term"
    }
  }
  if (isPicking) return { ...shown, placards, ballots: {} }
  // An election has everybody in its bar, also on a phone, and only the labels of its government
  if (game.subStatus.startsWith("election_voting")) {
    const government: [string, string][] = Object.entries(placards).filter(
      ([, placard]) => placard !== "last term",
    )
    return { ...shown, placards: Object.fromEntries(government) }
  }
  const isPresident: boolean = viewerId === presidentId
  // The President has the membership card in a window, over the players
  const isShownCard: boolean =
    game.subStatus === "presidentialPower_investigateLoyalty" && !isPresident
  if (HAND_PHASES.includes(game.subStatus) || isShownCard) {
    const [, enacting, vetoing]: string[] = HAND_PHASES
    const actorId: string = [enacting, vetoing].includes(game.subStatus)
      ? chancellorId
      : presidentId
    const isOwnMove: boolean = game.subStatus === vetoing ? isPresident : viewerId === actorId
    const actor: string = playersOf(game).find(({ id }) => id === actorId).name
    return {
      ...shown,
      players: isOwnMove ? [] : [actor],
      placards: isOwnMove ? {} : { [actor]: actorId === presidentId ? "president" : "chancellor" },
      ballots: {},
      executed: {},
    }
  }
  if (!isPhone) return { ...shown, placards }

  const ownName: string = playersOf(game).find(({ id }) => id === viewerId).name
  return {
    ...shown,
    players: shown.players.filter((name) => name !== ownName),
    placards: without(placards, ownName),
    ballots: without(shown.ballots, ownName),
  }
}

function without(record: Record<string, string>, name: string): Record<string, string> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== name))
}

/**
 * The part of a screen to compare with the server's copy of the game. Once the game is over, its
 * last government is in the past sessions, and whether it still shows is up to the server's version:
 * the screens are only compared with each other for that (see expectEnding).
 */
function comparable(game: any, shown: Shown | undefined): Partial<Shown> | undefined {
  if (shown === undefined || game.status !== "gameEnded") return shown
  return { phase: shown.phase, board: shown.board }
}

/** The new look has cards in the bar under the boards, so not the players. */
function hasCardsInBar({ phase, players }: Shown): boolean {
  // The President has the membership card in a window: only the others have it in the bar
  const isInvestigation: boolean = phase === "presidentialPower_investigateLoyalty"
  return HAND_PHASES.includes(phase) || (isInvestigation && players.length <= 1)
}

/** What is the same on every screen that shows these players: during a vote, not what they voted. */
function forEveryone(shown: Shown, players: string[]): unknown {
  const about: (record: Record<string, string>) => [string, string][] = (record) =>
    Object.entries(record)
      .filter(([name]) => players.includes(name))
      .sort(([a], [b]) => a.localeCompare(b))
  return {
    phase: shown.phase,
    board: shown.board,
    placards: about(shown.placards),
    // Players also see their own ballot
    ballots: about(shown.ballots).map(([name, face]) =>
      shown.phase === "election_voting" ? name : `${name}: ${face}`,
    ),
    executed: about(shown.executed),
  }
}

function playersOf(game: any): any[] {
  return Object.values(game.players)
}

function boardOf(game: any): { liberal: number; fascist: number } {
  return { liberal: 0, fascist: 0, ...game.policies?.board }
}
