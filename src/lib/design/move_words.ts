import { FAILED_GOVERNMENTS_LIMIT } from "$lib/board"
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

/** What the bar says during an election (see ElectionBar.svelte). */
export interface ElectionWords {
  /** On the sign. */
  readonly title: string
  /** The sign is red once a government is rejected. */
  readonly look: "green" | "red"
  readonly text: string
  /** After the text, in gold. */
  readonly who?: string
  /** At the bottom, for a player who has nothing to do. Left out for a spectator until the result. */
  readonly note?: string
  /** Under the note, in gold. */
  readonly detail?: string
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

/** An election, from the first vote to its result. */
export function electionWords({
  result,
  missing,
  canVote,
  vote,
  isExecuted,
}: {
  /** Left out while the vote is open. `fails` counts this one. */
  readonly result?: {
    readonly hasSucceeded: boolean
    readonly ja: number
    readonly nein: number
    readonly fails: number
  }
  /** The names of those who still have to vote. */
  readonly missing: readonly string[]
  readonly canVote: boolean
  /** What the player who looks voted. */
  readonly vote: boolean | undefined
  readonly isExecuted: boolean
}): ElectionWords {
  if (result !== undefined) {
    const text: string = `${result.ja} ja, ${result.nein} nein`
    return result.hasSucceeded
      ? { title: "Elected", look: "green", text, note: "The Government has succeeded" }
      : {
          title: "Rejected",
          look: "red",
          text,
          note: "The Government has failed",
          detail: `Election tracker: ${failsLeftText(result.fails)}`,
        }
  }

  const note: string | undefined = isExecuted
    ? "You were executed, you can't vote"
    : vote === undefined
    ? undefined
    : `You voted ${vote ? "ja" : "nein"}. Now the others have to vote too`
  const words: Pick<ElectionWords, "title" | "look" | "note"> = {
    title: "Election",
    look: "green",
    note,
  }
  return canVote || missing.length === 0
    ? { ...words, text: "Elect this government?" }
    : {
        ...words,
        text: "Waiting for",
        who: missing.length > 2 ? `${missing.length} players` : missing.join(" and "),
      }
}

/** How far the election tracker is from its end. */
function failsLeftText(fails: number): string {
  const left: number = FAILED_GOVERNMENTS_LIMIT - fails
  if (left <= 0) return "the top policy passes"
  return `${left === 1 ? "one more fail" : "two more fails"}\nand the top policy passes`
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
