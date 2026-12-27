import type { PlayerMembership } from "$lib/player"

/**
 * What the new look says while a government holds cards (see CardBar.svelte), and at the end of a
 * game.
 */
export interface MoveWords {
  /** In large letters. */
  readonly title: string
  readonly text: string
  /** Under the cards. */
  readonly note?: string
}

/** A move of the player who looks: a card to tap, then a button to press. */
export interface OwnMoveWords extends MoveWords {
  /** What the player taps: the card that goes, or the one that stays. */
  readonly picks: "discard" | "enact"
}

/** Who looks at the screen. */
export interface Viewer {
  readonly isPresident: boolean
  readonly isChancellor: boolean
}

/** The President looks at their three policies. */
export function presidentWords(): OwnMoveWords {
  return {
    title: "You drew three policies",
    text: "Tap one to discard, the remaining two will go to your Chancellor.",
    picks: "discard",
  }
}

/** The Chancellor looks at the two policies they were handed. */
export function chancellorWords(isVetoRefused: boolean, canAskForVeto: boolean): OwnMoveWords {
  return {
    title: "You are the Chancellor",
    text: `Tap the policy to enact, the other will be discarded.${
      canAskForVeto ? " You can also ask for a veto." : ""
    }`,
    note: isVetoRefused ? "The President refused your veto request." : undefined,
    picks: "enact",
  }
}

/** The others, while the President discards. */
export function presidentWaitingWords(president: string, { isChancellor }: Viewer): MoveWords {
  return {
    title: president,
    text: `The President is discarding a policy, the remaining two will go to ${
      isChancellor ? "you" : "their Chancellor"
    }.`,
  }
}

/** The others, while the Chancellor chooses. */
export function chancellorWaitingWords(
  chancellor: string,
  { isPresident }: Viewer,
  isVetoRefused: boolean,
  canAskForVeto: boolean,
): MoveWords {
  return {
    title: chancellor,
    text: `The Chancellor is enacting a policy, the other will be discarded.${
      canAskForVeto ? " They can also ask for a veto." : ""
    }`,
    note: isVetoRefused
      ? `${isPresident ? "You" : "The President"} refused their veto request.`
      : undefined,
  }
}

/** The Chancellor asks for a veto. The President answers, the others wait. */
export function vetoWords(chancellor: string, { isPresident }: Viewer): MoveWords {
  return isPresident
    ? {
        title: "You are the President",
        text: `Your Chancellor, ${chancellor}, asks for a veto.`,
        note: "If you accept, both policies will be discarded.",
      }
    : {
        title: chancellor,
        text: "The Chancellor asks for a veto.",
        note: "If the President accepts, both policies will be discarded.",
      }
}

/** The next three policies. The President looks at them, the others see their backs. */
export function peekWords(president: string, { isPresident }: Viewer): MoveWords {
  return isPresident
    ? { title: "You are the President", text: "These are the top three policies" }
    : { title: president, text: "The President is peeking at the next 3 policies" }
}

/** Under the policies the President looks at, from the top of the pile. */
export const PEEK_CAPTIONS: readonly string[] = ["Next", "Second", "Third"]

/** The President has investigated this player. */
export function membershipWords(name: string, membership: PlayerMembership): MoveWords {
  return membership === "liberal"
    ? { title: `${name} is a Liberal`, text: "You can tell the others,\nor keep it to yourself." }
    : {
        title: `${name} is a Fascist`,
        text: "They could also be Hitler.\nYou can tell the others, or lie.",
      }
}

/** The others, meanwhile. `investigated` is left out for that player. */
export function membershipWaitingWords(
  president: string,
  investigated: string | undefined,
): MoveWords {
  return {
    title: president,
    text: `The President is seeing ${
      investigated === undefined ? "your" : `${investigated}'s`
    } membership card`,
  }
}

export function teamName(team: PlayerMembership): string {
  return team === "liberal" ? "Liberals" : "Fascists"
}
