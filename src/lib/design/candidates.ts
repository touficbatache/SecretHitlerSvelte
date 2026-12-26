import type { Character } from "$lib/design/characters"
import type { Candidate, Obstacle, PickReason } from "$lib/design/picking"
import type { GameDataPlayers } from "$lib/game_data"
import type { Player } from "$lib/player"

/** The character of a player, only when the one who looks may know it. */
export function knownCharacter(
  player: Player | undefined,
  players: GameDataPlayers | undefined,
): Character | undefined {
  if (player === undefined || players?.visibleRolePlayerIds().includes(player.id) !== true) {
    return undefined
  }
  return player.assetReference as Character | undefined
}

/** Everybody but the President, with what keeps some of them from being picked. */
export function candidates(
  players: GameDataPlayers | undefined,
  reason: PickReason,
): readonly Candidate[] {
  const eligible: Set<string> = new Set(
    players?.eligibleForChancellor().map((player) => player.id) ?? [],
  )

  function obstacleOf(player: Player): Obstacle | undefined {
    if (player.isExecuted) return "Executed"
    if (reason === "nomination" && !eligible.has(player.id)) return "Last term"
    if (reason === "investigation" && player.isInvestigated) return "Investigated"
    return undefined
  }

  return (players?.all ?? [])
    .filter((player) => !player.isPresident)
    .map((player) => ({
      id: player.id,
      name: player.name,
      character: player.self
        ? (player.assetReference as Character | undefined)
        : knownCharacter(player, players),
      obstacle: obstacleOf(player),
      isReconnecting: !player.isConnected,
      isSelf: player.self,
    }))
}
