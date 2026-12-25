/** A game code. It can start with 0, or contain it anywhere. */
const GAME_CODE: RegExp = /^\d{6}$/

export function isGameCode(code: string): boolean {
  return GAME_CODE.test(code)
}

/** Where the app joins a game: opening it is enough (see routes/join). */
export function joinPath(code: string): string {
  return `/join/${code}`
}

/** Firebase's own address of the live app, and the one to share instead: it opens the same app. */
const FIREBASE_ORIGIN: string = "https://secret-hitler-test-app.web.app"
const SHARED_ORIGIN: string = "https://secrethitler.batache.com"

/** The link to send to other players. Anywhere else, on a developer's machine, it stays there. */
export function joinLink(origin: string, code: string): string {
  return new URL(joinPath(code), origin === FIREBASE_ORIGIN ? SHARED_ORIGIN : origin).toString()
}

/** The login page's address for someone who opened a join link signed out. */
export function loginPathToJoin(code: string): string {
  return `/login?next=${joinPath(code)}`
}

/**
 * Where to go after the login: the join link in `next`, and nothing else. Anyone can write a link
 * to the login page, and it mustn't send players to another site.
 */
export function pathAfterLogin(next: string | null): string {
  const code: string | undefined = next?.match(/^\/join\/(.*)$/)?.[1]
  return code !== undefined && isGameCode(code) ? joinPath(code) : "/"
}
