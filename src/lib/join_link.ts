import { FIREBASE_ORIGIN, SHARED_ORIGIN } from "$lib/live_site"

/** A game code. It can start with 0, or contain it anywhere. */
const GAME_CODE: RegExp = /^\d{6}$/

export function isGameCode(code: string): boolean {
  return GAME_CODE.test(code)
}

/** Where the app joins a game: opening it is enough (see routes/join). */
export function joinPath(code: string): string {
  return `/join/${code}`
}

/** The link to a page of the app. Anywhere else, on a developer's machine, it stays there. */
export function appLink(origin: string, path: string): string {
  return new URL(path, origin === FIREBASE_ORIGIN ? SHARED_ORIGIN : origin).toString()
}

/** The link to send to other players. */
export function joinLink(origin: string, code: string): string {
  return appLink(origin, joinPath(code))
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
