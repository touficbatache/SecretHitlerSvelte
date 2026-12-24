import { expect, test } from "@playwright/test"

import { ballotFace, hasElectionSucceeded } from "$lib/ballots"

test.describe("ballotFace", () => {
  test("a known vote is face up, a secret one shows its back", () => {
    expect(ballotFace(true)).toBe("ja")
    expect(ballotFace(false)).toBe("nein")
    expect(ballotFace("secret")).toBe("back")
  })

  test("a player who hasn't voted has no ballot", () => {
    expect(ballotFace(undefined)).toBeUndefined()
  })
})

test.describe("hasElectionSucceeded", () => {
  const threeJaTwoNein: { [playerId: string]: boolean } = {
    a: true,
    b: true,
    c: true,
    d: false,
    e: false,
  }

  test("uses the server's result when there is one", () => {
    expect(hasElectionSucceeded({ hasSucceeded: false, votes: threeJaTwoNein }, 5)).toBe(false)
    expect(hasElectionSucceeded({ hasSucceeded: true, votes: { a: false } }, 5)).toBe(true)
  })

  test("without it, a majority of the living players must have voted Ja", () => {
    expect(hasElectionSucceeded({ votes: threeJaTwoNein }, 5)).toBe(true)
    expect(hasElectionSucceeded({ votes: { a: true, b: true, c: false, d: false } }, 4)).toBe(false)
    expect(hasElectionSucceeded({ votes: undefined }, 5)).toBe(false)
    expect(hasElectionSucceeded(undefined, 5)).toBe(false)
  })
})
