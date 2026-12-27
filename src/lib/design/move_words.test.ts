import { expect, test } from "@playwright/test"

import { electionWords } from "$lib/design/move_words"

type Election = Parameters<typeof electionWords>[0]

const OPEN: Election = {
  missing: ["rim", "seif", "olivier"],
  canVote: false,
  vote: undefined,
  isExecuted: false,
}

test.describe("electionWords", () => {
  test("asks for a vote, then says who hasn't voted yet", () => {
    expect(electionWords({ ...OPEN, canVote: true })).toMatchObject({
      title: "Election",
      look: "green",
      text: "Elect this government?",
      note: undefined,
    })
    const voted: Election = { ...OPEN, vote: true }
    expect(electionWords(voted)).toMatchObject({
      title: "Election",
      text: "Waiting for",
      who: "3 players",
      note: "You voted ja. Now the others have to vote too",
    })
    expect(electionWords({ ...voted, vote: false, missing: ["rim", "seif"] })).toMatchObject({
      who: "rim and seif",
      note: "You voted nein. Now the others have to vote too",
    })
    expect(electionWords({ ...voted, missing: ["seif"] }).who).toBe("seif")
  })

  test("an executed player can't vote, and a spectator has nothing to be told", () => {
    expect(electionWords({ ...OPEN, isExecuted: true }).note).toBe(
      "You were executed, you can't vote",
    )
    expect(electionWords(OPEN).note).toBe(undefined)
  })

  test("the result has the count, and what a failed government leads to", () => {
    const failed: (fails: number) => string | undefined = (fails) =>
      electionWords({ ...OPEN, result: { hasSucceeded: false, ja: 3, nein: 3, fails } }).detail
    expect(
      electionWords({ ...OPEN, result: { hasSucceeded: true, ja: 4, nein: 2, fails: 1 } }),
    ).toEqual({
      title: "Elected",
      look: "green",
      text: "4 ja, 2 nein",
      note: "The Government has succeeded",
    })
    expect(
      electionWords({ ...OPEN, result: { hasSucceeded: false, ja: 3, nein: 3, fails: 1 } }),
    ).toMatchObject({ title: "Rejected", look: "red", note: "The Government has failed" })
    expect([1, 2, 3].map(failed)).toEqual([
      "Election tracker: two more fails\nand the top policy passes",
      "Election tracker: one more fail\nand the top policy passes",
      "Election tracker: the top policy passes",
    ])
  })
})
