import { expect, test } from "@playwright/test"

import { cardCaptions, discardQuestion } from "$lib/discard"

test("the cards are named by their place in the pile", () => {
  expect(cardCaptions(3)).toEqual(["Top card", "Middle card", "Bottom card"])
  expect(cardCaptions(2)).toEqual(["Top card", "Bottom card"])
})

test("the President is told what they discard and what they pass", () => {
  const hand: string[] = ["liberal", "fascist", "fascist"]
  expect(discardQuestion(hand, 0, "pass")).toBe(
    "You are about to discard a liberal policy and pass 2 fascist policies to your Chancellor.",
  )
  expect(discardQuestion(hand, 2, "pass")).toBe(
    "You are about to discard a fascist policy and pass a liberal and a fascist policy to your Chancellor.",
  )
})

test("the Chancellor is told what they discard and what they enact", () => {
  expect(discardQuestion(["liberal", "fascist"], 1, "enact")).toBe(
    "You are about to discard a fascist policy and enact a liberal policy.",
  )
  expect(discardQuestion(["fascist", "fascist"], 0, "enact")).toBe(
    "You are about to discard a fascist policy and enact a fascist policy.",
  )
})
