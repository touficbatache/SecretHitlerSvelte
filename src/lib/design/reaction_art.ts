import bravo from "$lib/design/art/reactions/bravo.svg"
import hmm from "$lib/design/art/reactions/hmm.svg"
import hurryUp from "$lib/design/art/reactions/hurry-up.svg"
import liar from "$lib/design/art/reactions/liar.svg"
import noChoice from "$lib/design/art/reactions/no-choice.svg"
import notMe from "$lib/design/art/reactions/not-me.svg"
import trustMe from "$lib/design/art/reactions/trust-me.svg"
import what from "$lib/design/art/reactions/what.svg"
import type { ReactionName } from "$lib/reactions"

/** The drawing of each reaction: 324 wide and 330 high, whatever it shows. */
export const REACTION_ART: Record<ReactionName, string> = {
  "trust-me": trustMe,
  liar,
  "not-me": notMe,
  "no-choice": noChoice,
  hmm,
  bravo,
  what,
  "hurry-up": hurryUp,
}
