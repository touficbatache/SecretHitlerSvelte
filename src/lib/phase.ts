/*
 * The phases of a game, as the server names them: ChamberStatus and ChamberSubStatus in objects.ts
 * of SecretHitlerFirebase. They only exist for the type check, which refuses a name that isn't
 * here. Nothing checks what the server really sends.
 */

export type GameStatus =
  | "waiting"
  | "settingUp"
  | "election"
  | "legislativeSession"
  | "presidentialPower"
  | "gameEnded"
  /** The owner left the lobby: the game is about to be removed. */
  | "deleted"

export type GameSubStatus =
  | "election_presidentChoosingChancellor"
  | "election_voting"
  | "election_votingEnded"
  | "legislativeSession_presidentDiscardingPolicy"
  | "legislativeSession_chancellorDiscardingPolicy"
  | "legislativeSession_sessionEndedWithPolicyEnactment"
  | "legislativeSession_chancellorSeekingVeto"
  | "legislativeSession_sessionEndedWithVeto"
  | "presidentialPower_policyPeek"
  | "presidentialPower_investigateLoyalty"
  | "presidentialPower_callSpecialElection"
  | "presidentialPower_execution"
  | "gameEnded_liberal"
  | "gameEnded_fascist"
