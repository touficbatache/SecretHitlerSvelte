<script lang="ts">
  import { page } from "$app/stores"
  import { candidates } from "$lib/design/candidates"
  import PickBar from "$lib/design/PickBar.svelte"
  import type { PickReason } from "$lib/design/picking"
  import { previewGame } from "$lib/design/screens/previews/table_game"
  import { previewReactions } from "$lib/design/screens/previews/table_reactions"
  import Table from "$lib/design/screens/Table.svelte"
  import type { GameData } from "$lib/game_data"
  import type { GameSubStatus } from "$lib/phase"
  import { statusText } from "$lib/status_text"
  import { ownTurnText } from "$lib/turn"

  const PHASES: Record<string, GameSubStatus> = {
    idle: "legislativeSession_presidentDiscardingPolicy",
    vote: "election_voting",
    ended: "election_votingEnded",
    over: "gameEnded_fascist",
    nomination: "election_presidentChoosingChancellor",
    execution: "presidentialPower_execution",
    investigation: "presidentialPower_investigateLoyalty",
    specialElection: "presidentialPower_callSpecialElection",
  }

  const query: URLSearchParams = $page.url.searchParams
  const phase: string = query.get("phase") ?? "idle"
  const isPicking: boolean = !["idle", "vote", "ended", "over"].includes(phase)
  const reason: PickReason = phase as PickReason

  const gameData: GameData = previewGame(PHASES[phase], query)
</script>

<Table
  {gameData}
  hasBar={isPicking}
  leaveLabel={query.has("old") ? "Back" : undefined}
  title={query.has("old")
    ? "This game was never finished"
    : ownTurnText(gameData) ?? statusText(gameData.subStatus)}
  reactions={previewReactions(gameData, query)}
  watching={query.has("watching")}
>
  <svelte:fragment slot="bar">
    {#if isPicking}<PickBar
        players={candidates(gameData.players, reason)}
        president={query.get("me") === "president"
          ? undefined
          : gameData.currentSession?.president()}
        {reason}
        team={gameData.players.self?.membership}
      />{/if}
  </svelte:fragment>
</Table>
