/** What happens to the cards that aren't discarded: the President passes them, the Chancellor enacts. */
export type DiscardOutcome = "pass" | "enact"

/** Where each card of a hand was in the pile, from the top. A hand has 2 or 3 cards. */
export function cardCaptions(cardCount: number): string[] {
  return cardCount === 2 ? ["Top card", "Bottom card"] : ["Top card", "Middle card", "Bottom card"]
}

/** "a liberal policy", "2 fascist policies", or "a liberal and a fascist policy". */
export function describePolicies(policies: readonly string[]): string {
  const [first, second] = policies
  if (second === undefined) return `a ${first} policy`
  return first === second ? `2 ${first} policies` : `a ${first} and a ${second} policy`
}

/** The question asked before a discard: what goes, and what happens to the rest of the hand. */
export function discardQuestion(
  hand: readonly string[],
  discardedIndex: number,
  outcome: DiscardOutcome,
): string {
  const kept: string[] = hand.filter((_, index) => index !== discardedIndex)
  const rest: string =
    outcome === "enact"
      ? `enact ${describePolicies(kept)}`
      : `pass ${describePolicies(kept)} to your Chancellor`
  return `You are about to discard ${describePolicies([hand[discardedIndex]])} and ${rest}.`
}
