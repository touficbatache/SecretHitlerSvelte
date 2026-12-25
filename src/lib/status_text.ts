import type { GameSubStatus } from "$lib/phase"

/** What is happening in the game, in the words shown to everyone, keyed by its sub-status. */
export function statusText(subStatus: GameSubStatus | undefined): string | undefined {
  switch (subStatus) {
    case "election_presidentChoosingChancellor":
      return "The President is choosing their Chancellor"
    case "election_voting":
      return "A vote is taking place"
    case "election_votingEnded":
      return "Voting has ended"
    case "legislativeSession_presidentDiscardingPolicy":
      return "The President is discarding a policy"
    case "legislativeSession_chancellorDiscardingPolicy":
      return "The Chancellor is discarding a policy"
    case "legislativeSession_chancellorSeekingVeto":
      return "The Chancellor is seeking a Veto"
    case "presidentialPower_policyPeek":
      return "The President is peeking at the policies"
    case "presidentialPower_investigateLoyalty":
      return "The President is investigating a player"
    case "presidentialPower_callSpecialElection":
      return "The President's calling for a special election"
    case "presidentialPower_execution":
      return "The President is executing a player"
    case "gameEnded_liberal":
    case "gameEnded_fascist":
      return "The game is over"
  }
}
