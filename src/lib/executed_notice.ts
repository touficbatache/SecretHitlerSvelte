/**
 * Remembers the game whose "You were executed" screen this player has closed, so that reloading the
 * page doesn't show it again. Only the last game: a player is in one game at a time.
 */
const KEY: string = "executedNoticeClosed"

export function isExecutedNoticeClosed(gameCode: string): boolean {
  try {
    return localStorage.getItem(KEY) === gameCode
  } catch {
    return false
  }
}

export function closeExecutedNotice(gameCode: string) {
  try {
    localStorage.setItem(KEY, gameCode)
  } catch {
    // Storage is full or blocked: the screen comes back after a reload
  }
}
