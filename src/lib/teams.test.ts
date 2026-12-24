import { expect, test } from "@playwright/test"

import type { Player } from "$lib/player"
import { fascistsForIntro, teamPanelPlayers } from "$lib/teams"

const PICTURES: string[] = Object.freeze([
  "liberal_3",
  "hitler",
  "fascist_snake",
  "liberal_1",
  "fascist_frog",
]) as string[]

test.describe("teamPanelPlayers", () => {
  const pictures: (players: Player[]) => (string | undefined)[] = (players) =>
    players.map((player) => player.assetReference)

  test("lists each team's pictures in order, whatever the order they come in", () => {
    for (const given of [PICTURES, [...PICTURES].reverse()]) {
      expect(pictures(teamPanelPlayers(given, "liberal"))).toEqual(["liberal_1", "liberal_3"])
      expect(pictures(teamPanelPlayers(given, "fascist"))).toEqual([
        "fascist_frog",
        "fascist_snake",
        "hitler",
      ])
    }
  })

  test("says nothing about a player: no name, and no state", () => {
    for (const player of teamPanelPlayers(PICTURES, "liberal")) {
      expect(player.name).toBe("")
      expect(player.isConnected).toBe(true)
      expect(player.vote()).toBeUndefined()
      for (const [key, value] of Object.entries(player)) {
        if (key !== "isConnected" && typeof value === "boolean") expect(value, key).toBe(false)
      }
    }
  })

  test("is empty before the game starts", () => {
    expect(teamPanelPlayers(undefined, "liberal")).toEqual([])
  })
})

test.describe("fascistsForIntro", () => {
  function player(name: string, assetReference: string | undefined, self: boolean = false): Player {
    return { id: name, name, assetReference, self } as Player
  }

  test("puts Hitler first, then the viewer, then the others by picture", () => {
    const players: Player[] = [
      player("ann", "fascist_frog"),
      player("ben", "hitler"),
      player("cat", "fascist_snake", true),
      player("dan", "liberal_1"),
    ]
    expect(fascistsForIntro(PICTURES, players)).toEqual([
      { picture: "hitler", name: "ben" },
      { picture: "fascist_snake", name: "cat" },
      { picture: "fascist_frog", name: "ann" },
    ])
  })

  test("a Hitler who doesn't know their team sees the pictures without the names", () => {
    const players: Player[] = [
      player("ann", undefined),
      player("ben", "hitler", true),
      player("cat", undefined),
    ]
    expect(fascistsForIntro(PICTURES, players)).toEqual([
      { picture: "hitler", name: "ben" },
      { picture: "fascist_frog", name: undefined },
      { picture: "fascist_snake", name: undefined },
    ])
  })

  test("is empty before the game starts", () => {
    expect(fascistsForIntro(undefined, undefined)).toEqual([])
  })
})
