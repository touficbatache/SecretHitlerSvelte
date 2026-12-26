import type { Character } from "$lib/design/characters"

/** What the President picks a player for. */
export type PickReason = "nomination" | "execution" | "investigation" | "specialElection"

interface PickTexts {
  /** Asked to the President. */
  readonly question: string
  /** Told to the others meanwhile. */
  readonly waiting: string
  /** On the button that confirms. */
  readonly confirm: string
  readonly button: "mint" | "scarlet"
  /** On the picked player. */
  readonly tag: string
  readonly tagLook: "gold" | "silver" | "silver long" | "target"
}

export const PICKS: Readonly<Record<PickReason, PickTexts>> = {
  nomination: {
    question: "Choose your Chancellor",
    waiting: "The President is choosing their Chancellor...",
    confirm: "Nominate",
    button: "mint",
    tag: "CHANCELLOR",
    tagLook: "silver long",
  },
  execution: {
    question: "Execute a player",
    waiting: "The President is executing a player...",
    confirm: "Execute",
    button: "scarlet",
    tag: "TARGET",
    tagLook: "target",
  },
  investigation: {
    question: "Investigate a player's loyalty",
    waiting: "The President is investigating a player's loyalty",
    confirm: "Investigate",
    button: "mint",
    tag: "SUSPECT",
    tagLook: "silver",
  },
  specialElection: {
    question: "Choose the next President",
    waiting: "The President is choosing his successor...",
    confirm: "Designate",
    button: "mint",
    tag: "PRESIDENT",
    tagLook: "gold",
  },
}

/** Why a player can't be picked. */
export type Obstacle = "Last term" | "Investigated" | "Executed"

export const OBSTACLE_LOOKS: Readonly<Record<Obstacle, "grey" | "grey long" | "dead">> = {
  "Last term": "grey",
  Investigated: "grey long",
  Executed: "dead",
}

/** A player the President may pick, or would without an obstacle. */
export interface Candidate {
  readonly id: string
  readonly name: string
  /** Only when the player who looks may know it: their own, and fascists know their teammates. */
  readonly character?: Character
  readonly obstacle?: Obstacle
  readonly isReconnecting?: boolean
  /** This is the player who looks at the screen, while somebody else picks. */
  readonly isSelf?: boolean
}
