import { expect, test } from "@playwright/test"

import { areBallotsSecret, ballotFace, hasElectionSucceeded } from "$lib/ballots"

test.describe("areBallotsSecret", () => {
  test("ballots are secret while the vote is open", () => {
    expect(areBallotsSecret("election_voting")).toBe(true)
  })

  for (const subStatus of [
    "election_votingEnded",
    "legislativeSession_presidentDiscardingPolicy",
    "gameEnded_fascist",
    undefined,
  ]) {
    test(`ballots are public during ${subStatus}`, () => {
      expect(areBallotsSecret(subStatus)).toBe(false)
    })
  }
})

test.describe("ballotFace", () => {
  test("a secret ballot shows its back, whatever the vote", () => {
    expect(ballotFace(true, true)).toBe("back")
    expect(ballotFace(false, true)).toBe("back")
  })

  test("a revealed ballot shows the vote", () => {
    expect(ballotFace(true, false)).toBe("ja")
    expect(ballotFace(false, false)).toBe("nein")
  })

  test("a player may look at their own ballot while the others are secret", () => {
    expect(ballotFace(true, true, true)).toBe("ja")
    expect(ballotFace(false, true, true)).toBe("nein")
    expect(ballotFace(false, true, false)).toBe("back")
  })

  test("a player who hasn't voted has no ballot, secret or not", () => {
    expect(ballotFace(undefined, true)).toBeUndefined()
    expect(ballotFace(undefined, false)).toBeUndefined()
    expect(ballotFace(undefined, true, true)).toBeUndefined()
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
