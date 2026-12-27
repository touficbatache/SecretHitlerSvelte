import { type Readable, type Writable, writable } from "svelte/store"

import type { Player } from "$lib/player"

export interface OfflineWatch {
  /** Those of the followed players who are away for longer than the grace period. */
  readonly away: Readable<readonly Player[]>
  /** The players the game waits for now. */
  follow: (players: readonly Player[]) => void
  stop: () => void
}

/**
 * Who the game waits for because they are offline. The grace period ignores short drops, such as a
 * page reload or a network switch.
 */
export function watchOffline(gracePeriodMs: number = 5000): OfflineWatch {
  const away: Writable<readonly Player[]> = writable([])
  const offlineSince: Map<string, number> = new Map()
  let offline: readonly Player[] = []
  let ticker: ReturnType<typeof setInterval> | undefined

  function update() {
    const now: number = Date.now()
    away.set(
      offline.filter((player) => now - (offlineSince.get(player.id) ?? now) >= gracePeriodMs),
    )
  }

  function stop() {
    clearInterval(ticker)
    ticker = undefined
  }

  function follow(players: readonly Player[]) {
    offline = players.filter((player) => !player.self && !player.isConnected)
    const ids: Set<string> = new Set(offline.map((player) => player.id))
    for (const id of offlineSince.keys()) {
      if (!ids.has(id)) offlineSince.delete(id)
    }
    for (const id of ids) {
      if (!offlineSince.has(id)) offlineSince.set(id, Date.now())
    }
    update()

    if (ids.size === 0) stop()
    else ticker ??= setInterval(update, 1000)
  }

  return { away, follow, stop }
}
