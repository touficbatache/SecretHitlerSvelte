/**
 * The new look is a beta: each player turns it on or off in the home page's menu, for the device
 * they are on. It only changes what is on the screen: the same accounts, games and server are behind
 * both looks.
 */

const DESIGN_KEY: string = "design"

/** Whether this browser shows the screens that have the new look. */
export function usesNewLook(): boolean {
  // The previews (see routes/design/[screen]) only exist in the new look
  if (window.location.pathname.startsWith("/design/")) return true
  try {
    return localStorage.getItem(DESIGN_KEY) === "new"
  } catch {
    // Without site data (see local_session.ts), nothing is remembered: today's look
    return false
  }
}

/** Turns the new look on or off, and opens the page again in the other one. */
export function setNewLook(isOn: boolean): void {
  try {
    if (isOn) localStorage.setItem(DESIGN_KEY, "new")
    else localStorage.removeItem(DESIGN_KEY)
  } catch (error) {
    console.error("Couldn't remember the look:", error)
  }
  window.location.reload()
}

/** What the page about the player's email, phone number and Google account is called. */
export function accountPageName(): string {
  return usesNewLook() ? "Account settings" : "My account"
}

/** The pages that have the new look so far. The others still open in today's. */
export function hasNewLook(routeId: string | null | undefined): boolean {
  return [
    "/(home)",
    "/createGame",
    "/joinGame",
    "/waitingRoom",
    "/(home)/login",
    "/logout",
    "/(home)/account",
    "/(home)/profile",
    "/history",
    "/history/[id]",
    "/intro",
    "/gameplay",
    "/watch/[code]",
    "/join/[code]",
    "/playAgain",
    "/reconnect",
  ].includes(routeId ?? "")
}
