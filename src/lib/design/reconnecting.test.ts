import { expect, test } from "@playwright/test"

import { barReconnectingText, reconnectingWords } from "$lib/design/reconnecting"
import type { Player } from "$lib/player"

function player(name: string): Player {
  return { id: name, name } as Player
}

const [carol, dave, eve]: Player[] = ["carol", "dave", "eve"].map(player)

test.describe("reconnectingWords", () => {
  test("says nothing while the game waits for nobody", () => {
    expect(reconnectingWords([])).toBeUndefined()
  })

  test("names one or two players, and counts more", () => {
    expect(reconnectingWords([carol])).toEqual({ who: "carol", rest: " is reconnecting" })
    expect(reconnectingWords([carol, dave])).toEqual({
      who: "carol and dave",
      rest: " are reconnecting",
    })
    expect(reconnectingWords([carol, dave, eve])).toEqual({
      who: "3 players",
      rest: " are reconnecting",
    })
  })
})

test.describe("barReconnectingText", () => {
  test("doesn't repeat the name of the player that the bar shows", () => {
    expect(barReconnectingText([carol], carol)).toBe("Reconnecting…")
  })

  test("names the President while the bar shows the Chancellor, during a veto", () => {
    expect(barReconnectingText([carol], dave)).toBe("carol is reconnecting…")
  })

  test("says nothing while the game waits for nobody", () => {
    expect(barReconnectingText([], carol)).toBeUndefined()
  })
})
