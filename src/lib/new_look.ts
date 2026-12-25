/**
 * The new look is being built screen by screen. Until it is ready, only a browser that has opened
 * the app with `?design=new` sees it, and `?design=old` brings today's look back. It only changes
 * what is on the screen: the same accounts, games and server are behind both.
 */

const DESIGN_KEY: string = "design"

/** Whether this browser shows the screens that already have the new look. */
export function usesNewLook(): boolean {
  // The previews (see routes/design/[screen]) only exist in the new look
  if (window.location.pathname.startsWith("/design/")) return true
  try {
    const asked: string | null = new URLSearchParams(window.location.search).get(DESIGN_KEY)
    if (asked === "new") localStorage.setItem(DESIGN_KEY, asked)
    else if (asked !== null) localStorage.removeItem(DESIGN_KEY)
    return localStorage.getItem(DESIGN_KEY) === "new"
  } catch {
    // Without site data (see local_session.ts), nothing is remembered: today's look
    return false
  }
}

/** The pages that have the new look so far. The others still open in today's. */
export function hasNewLook(routeId: string | null | undefined): boolean {
  return [
    "/",
    "/createGame",
    "/joinGame",
    "/waitingRoom",
    "/login",
    "/logout",
    "/account",
    "/history",
    "/intro",
    "/gameplay",
    "/watch/[code]",
  ].includes(routeId ?? "")
}
