import type { GameData, Policy } from "$lib/game_data"
import type { Player } from "$lib/player"

/** Something that just happened in the game, to tell every player about. */
export interface Moment {
  text: string
  /** The policy it is about, to show its card. */
  policy?: Policy
}

export interface Enactment {
  policy: Policy
  /** Enacted from the top of the pile after 3 failed governments, not by a government. */
  chaos: boolean
}

/**
 * The policy enacted between two successive states of the game, if there was one.
 *
 * Every change the server makes raises `rev` by 1. Anything else than the very next one isn't news:
 * it's the first state of a page that just opened, a player back after missing some changes, or the
 * same state again, because someone's connection changed. Nothing either once the game is over: the
 * end screen says why.
 */
export function enactment(
  previous: GameData | undefined,
  next: GameData | undefined,
): Enactment | undefined {
  if (previous === undefined || next === undefined) return undefined
  if (next.rev !== previous.rev + 1 || next.status === "gameEnded") return undefined

  const policies: Policy[] = ["liberal", "fascist"]
  const policy: Policy | undefined = policies.find(
    (policy) => (next.policies.board?.[policy] ?? 0) > (previous.policies.board?.[policy] ?? 0),
  )
  if (policy === undefined) return undefined
  return { policy, chaos: previous.pendingTransition?.kind === "frustratedPopulace" }
}

export function enactmentMoment({ policy, chaos }: Enactment): Moment {
  return {
    text: chaos
      ? `After 3 failed governments, a ${policy} policy was enacted`
      : `A ${policy} policy was enacted`,
    policy,
  }
}

/** What to show for as long as the game stays in a pause that has no window of its own. */
export function pauseMoment(gameData: GameData | undefined): Moment | undefined {
  switch (gameData?.subStatus) {
    case "legislativeSession_sessionEndedWithVeto":
      return { text: "The President accepted the veto, no policy was enacted" }
    case "legislativeSession_sessionEndedWithPolicyEnactment": {
      const policy: Policy | undefined = gameData.currentSession?.enactedPolicy
      return policy !== undefined
        ? enactmentMoment({ policy, chaos: false })
        : { text: "A policy was enacted" }
    }
  }
}

export function executionText(executed: Player): string {
  return executed.self ? "You were executed" : `${executed.name} was executed`
}
