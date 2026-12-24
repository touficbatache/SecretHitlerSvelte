import { expect, test } from "@playwright/test"

import type { Player } from "$lib/player"
import { fascistsForIntro, teamPanelPlayers } from "$lib/teams"

function player(id: string, assetReference: string, extra: Partial<Player> = {}): Player {
  return {
    id,
    assetReference,
    name: id,
    role: assetReference === "hitler" ? "hitler" : "liberal",
    membership: "liberal",
    self: false,
    isConnected: true,
    isExecuted: false,
    isInvestigated: false,
    isPresident: false,
    isChancellor: false,
    isPreviousChancellor: false,
    vote: () => undefined,
    ...extra,
  }
}

const pictures: (players: Player[]) => (string | undefined)[] = (players) =>
  players.map((p) => p.assetReference)

/** What a player looks like on screen: everything but the id, which is never drawn. */
function appearance(players: Player[]): unknown[] {
  return players.map((player) => ({ ...player, id: undefined, vote: player.vote() }))
}

/** Every order the same players can sit in. */
function seatings<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items]
  return items.flatMap((item, index) =>
    seatings([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
  )
}

test.describe("teamPanelPlayers", () => {
  test("lists the pictures in the same order wherever the players sit", () => {
    const team: Player[] = [
      player("a", "liberal_3"),
      player("b", "liberal_1"),
      player("c", "liberal_4"),
      player("d", "liberal_2"),
    ]
    for (const seating of seatings(team)) {
      expect(pictures(teamPanelPlayers(seating))).toEqual([
        "liberal_1",
        "liberal_2",
        "liberal_3",
        "liberal_4",
      ])
    }
  })

  test("gives the same order every time it is asked", () => {
    const team: Player[] = [player("a", "fascist_snake"), player("b", "hitler"), player("c", "x")]
    const first: Player[] = teamPanelPlayers(team)
    for (let i: number = 0; i < 20; i++) {
      expect(pictures(teamPanelPlayers(team))).toEqual(pictures(first))
    }
  })

  test("leaves the game's own list and players untouched", () => {
    const executed: Player = Object.freeze(player("a", "liberal_2", { isExecuted: true }))
    const team: readonly Player[] = Object.freeze([executed, player("b", "liberal_1")])

    const listed: Player[] = teamPanelPlayers(team)

    expect(team.map((p) => p.id)).toEqual(["a", "b"])
    expect(executed.isExecuted).toBe(true)
    expect(listed).not.toBe(team)
    expect(listed.find((p) => p.id === "a")).not.toBe(executed)
  })

  test("an executed player looks like any other", () => {
    const alive: Player[] = [player("a", "liberal_1"), player("b", "liberal_2")]
    const withExecuted: Player[] = [
      player("a", "liberal_1"),
      player("b", "liberal_2", { isExecuted: true }),
    ]
    expect(teamPanelPlayers(withExecuted).every((p) => !p.isExecuted)).toBe(true)
    expect(appearance(teamPanelPlayers(withExecuted))).toEqual(appearance(teamPanelPlayers(alive)))
  })

  test("carries nothing about a player but the picture and the team", () => {
    const busy: Player = player("a", "liberal_1", {
      self: true,
      isConnected: false,
      isExecuted: true,
      isInvestigated: true,
      isPresident: true,
      isPreviousPresident: true,
      isChancellor: true,
      isPreviousChancellor: true,
      vote: () => true,
    })
    expect(appearance(teamPanelPlayers([busy]))).toEqual(
      appearance([player("a", "liberal_1", { name: "", isPreviousPresident: false })]),
    )
  })

  test("is empty without players", () => {
    expect(teamPanelPlayers(undefined)).toEqual([])
  })
})

test.describe("fascistsForIntro", () => {
  const hitler: Player = player("h", "hitler")
  const frog: Player = player("f", "fascist_frog")
  const snake: Player = player("s", "fascist_snake", { self: true })
  const lizard: Player = player("l", "fascist_lizard")

  test("puts Hitler first, then the viewer, then the others by picture", () => {
    for (const seating of seatings([lizard, snake, frog, hitler])) {
      expect(fascistsForIntro(seating).map((p) => p.id)).toEqual(["h", "s", "f", "l"])
    }
  })

  test("leaves the game's own list in its order", () => {
    const team: readonly Player[] = Object.freeze([frog, snake, hitler])
    expect(fascistsForIntro(team).map((p) => p.id)).toEqual(["h", "s", "f"])
    expect(team.map((p) => p.id)).toEqual(["f", "s", "h"])
  })

  test("is empty without players", () => {
    expect(fascistsForIntro(undefined)).toEqual([])
  })
})
