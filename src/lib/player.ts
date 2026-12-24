export interface Player {
  readonly id: string
  /** The picture, which tells the role: undefined unless this player may know the role. */
  readonly assetReference: string | undefined
  readonly name: string
  readonly role: PlayerRole | undefined
  readonly membership: PlayerMembership | undefined
  readonly self: boolean
  readonly isConnected: boolean
  readonly isExecuted: boolean
  readonly isInvestigated: boolean
  readonly isPresident: boolean
  isPreviousPresident?: boolean
  readonly isChancellor: boolean
  readonly isPreviousChancellor: boolean
  /** The player's vote in the current election, undefined while they haven't voted. */
  readonly vote: () => Vote | undefined
}

/** Ja or Nein. While the vote is open, the others' votes are "secret": the rules reveal them all
 * together, once the last one is in. */
export type Vote = boolean | "secret"

export type PlayerRole = "liberal" | "fascist" | "hitler"

export type PlayerMembership = "liberal" | "fascist"
