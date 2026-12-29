import { expect, test } from "@playwright/test"
import { get } from "svelte/store"

import {
  allowedReactions,
  betweenBoards,
  isReactionName,
  laneFor,
  REACTION_MS,
  type ReactionStage,
  reactionStage,
  type ShownReaction,
} from "$lib/reactions"

function shown(playerId: string, lane: ShownReaction["lane"]): ShownReaction {
  return { id: 1, playerId, name: "bravo", since: 0, lane }
}

const sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))
const said: (stage: ReactionStage) => string[] = (stage) =>
  get(stage.shown).map((r) => `${r.playerId}: ${r.name}`)

test("an executed player only has two reactions", () => {
  expect(allowedReactions("all")).toHaveLength(8)
  expect(allowedReactions("executed").map((r) => r.words)).toEqual(["Bravo", "What?!"])
})

test("a reaction that this version doesn't know isn't shown", () => {
  expect(isReactionName("hmm")).toBe(true)
  for (const name of ["", "toString", "wave", undefined, 3])
    expect(isReactionName(name)).toBe(false)
})

test("between the boards: left, right, middle, then in the place of the oldest", () => {
  const [ann, ben, cat]: ShownReaction[] = [
    shown("ann", "left"),
    shown("ben", "right"),
    shown("cat", "middle"),
  ]
  expect(laneFor([])).toBe("left")
  expect(laneFor([ann])).toBe("right")
  expect(laneFor([ann, ben])).toBe("middle")
  // Whoever ends leaves a free place
  expect(laneFor([ben, cat])).toBe("left")
  expect(laneFor([ann, ben, cat])).toBe("left")

  const dan: ShownReaction = shown("dan", "left")
  expect(betweenBoards([ann, ben, cat, dan])).toEqual([ben, cat, dan])
  // Now ben's is the oldest that shows
  expect(laneFor([ann, ben, cat, dan])).toBe("right")
})

test("each player has one reaction at a time, and the next one waits for its end", async () => {
  const stage: ReactionStage = reactionStage(() => "ann")
  stage.show("ann", "hmm")
  stage.show("ben", "bravo")
  stage.show("ben", "what")
  expect(said(stage)).toEqual(["ann: hmm", "ben: bravo"])
  // This player's own is above their button: it takes no place between the boards
  expect(get(stage.shown)[1].lane).toBe("left")
  expect(stage.isShowing("ben")).toBe(true)

  await sleep(REACTION_MS + 200)
  expect(said(stage)).toEqual(["ben: what"])
  expect(stage.isShowing("ann")).toBe(false)

  await sleep(REACTION_MS)
  expect(said(stage)).toEqual([])
})

test("nothing shows any more once they are removed", async () => {
  const stage: ReactionStage = reactionStage(() => undefined)
  stage.show("ann", "hmm")
  stage.show("ben", "bravo")
  stage.show("ben", "what")
  stage.remove("ann")
  expect(said(stage)).toEqual(["ben: bravo"])
  stage.remove()
  await sleep(REACTION_MS + 200)
  expect(said(stage)).toEqual([])
})
