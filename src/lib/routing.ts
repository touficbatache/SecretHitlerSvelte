import type { GameStatus } from "$lib/phase"

/** Routes where the player is in a game: the waiting room, the intro and the gameplay. */
const GAME_ROUTE_IDS: string[] = ["/waitingRoom", "/intro", "/gameplay"]

export function isGameRoute(routeId: string | null | undefined): boolean {
  return routeId != null && GAME_ROUTE_IDS.includes(routeId)
}

/** Whether this address leads into a game: the player's own, one to join from a link, or one to watch. */
export function isGameAddress(path: string): boolean {
  return isGameRoute(path) || /^\/(join|reconnect|watch)(\/|$)/.test(path)
}

/** The address of a page from its file: groups like (home) aren't in it, and any code will do. */
export function addressOf(file: string): string {
  const path: string = file
    .replace("/src/routes", "")
    .replace("/+page.svelte", "")
    .replace(/\/\([^)]+\)/g, "")
    .replace(/\[[^\]]+\]/g, "0")
  return path || "/"
}

/** Whether a page needs neither an account nor the server: the previews of the new look. */
export function isStandalonePage(routeId: string | null | undefined): boolean {
  return routeId === "/design" || routeId === "/design/[screen]"
}

/**
 * Whether a player without a nickname can be asked for one on this page. Not over a game they play
 * or look at: the window can't be closed, and it would hide the game.
 */
export function canAskForNickname(routeId: string | null | undefined): boolean {
  return !isGameRoute(routeId) && routeId !== "/watch/[code]" && routeId !== "/history/[id]"
}

/**
 * Pages where a game starts, or where one is chosen: the player needs a verified email there. The
 * pages about them and their account start with it too.
 */
const EMAIL_ROUTE_IDS: string[] = [
  "/(home)",
  "/createGame",
  "/joinGame",
  "/join/[code]",
  "/playAgain",
  "/(home)/account",
  "/(home)/profile",
]

/**
 * Whether a player without a verified email is asked for one on this page. Never on a game's own
 * pages: linking an email can sign out the device they play on.
 */
export function needsVerifiedEmail(routeId: string | null | undefined): boolean {
  return routeId != null && EMAIL_ROUTE_IDS.includes(routeId)
}

/**
 * The game page matching the game's status, or undefined while the status isn't known yet
 * (still loading, or the game is being closed and the player is about to be sent home).
 */
export function routeForPhase(
  gameCode: string | undefined,
  status: GameStatus | undefined,
): string | undefined {
  if (gameCode === undefined) return "/"

  switch (status) {
    case undefined:
    case "deleted":
      return undefined
    case "waiting":
      return "/waitingRoom"
    case "settingUp":
      return "/intro"
    default:
      return "/gameplay"
  }
}
