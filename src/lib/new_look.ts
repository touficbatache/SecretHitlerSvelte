/**
 * Everybody has the new look. The old one is still in the code, marked OLD LOOK, and nothing in the
 * app leads to it: docs/old-look.md says how to see it, and how to take it out.
 */

const DESIGN_KEY: string = "design"

/** Whether this browser shows the new look. src/app.html asks the same before anything is downloaded. */
export function usesNewLook(): boolean {
  // The previews (see routes/design/[screen]) only exist in the new look
  if (window.location.pathname.startsWith("/design/")) return true
  try {
    return localStorage.getItem(DESIGN_KEY) !== "old"
  } catch {
    // Without site data (see local_session.ts), nothing is remembered
    return true
  }
}

/** What the page about the player's email, phone number and Google account is called. */
export function accountPageName(): string {
  return usesNewLook() ? "Account settings" : "My account"
}

/** The pages that have the new look. */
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
