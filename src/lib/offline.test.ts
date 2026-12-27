import { expect, test } from "@playwright/test"
import { get } from "svelte/store"

import { type OfflineWatch, watchOffline } from "$lib/offline"
import type { Player } from "$lib/player"

function player(name: string, isConnected: boolean, self: boolean = false): Player {
  return { id: name, name, isConnected, self } as Player
}

const away: (watch: OfflineWatch) => string[] = (watch) =>
  get(watch.away).map((player) => player.name)

test("a player is away only after the grace period, and until they are back", async () => {
  const watch: OfflineWatch = watchOffline(500)
  watch.follow([player("carol", false), player("dave", true)])
  expect(away(watch)).toEqual([])
  await expect.poll(() => away(watch), { timeout: 5000 }).toEqual(["carol"])

  watch.follow([player("carol", true), player("dave", true)])
  expect(away(watch)).toEqual([])
  // A new drop has its own grace period
  watch.follow([player("carol", false)])
  expect(away(watch)).toEqual([])
  watch.stop()
})

test("the player of this device is never away for themselves", () => {
  const watch: OfflineWatch = watchOffline(0)
  watch.follow([player("alice", false, true), player("bob", false)])
  expect(away(watch)).toEqual(["bob"])
  watch.stop()
})
