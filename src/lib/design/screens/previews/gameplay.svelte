<script lang="ts">
  /**
   * The game's real page, with a made-up game: /design/gameplay?phase=election_voting. With ?moves,
   * the government discards and enacts its policies, again and again.
   */
  import { onDestroy, setContext } from "svelte"
  import { type Writable, writable } from "svelte/store"

  import Gameplay from "../../../../routes/gameplay/+page.svelte"

  import { page } from "$app/stores"
  import { previewGame } from "$lib/design/screens/previews/table_game"
  import { previewReactions } from "$lib/design/screens/previews/table_reactions"
  import type { GameData } from "$lib/game_data"
  import type { GameSubStatus } from "$lib/phase"
  import { powerCacheKey, writePowerCache } from "$lib/power_cache"

  const query: URLSearchParams = $page.url.searchParams

  // Nobody answers a preview: these are the policies of ?phase=presidentialPower_policyPeek
  const [gameCode, game]: [string, GameData] = [
    $page.data.gameCode,
    previewGame((query.get("phase") ?? "election_voting") as GameSubStatus, query),
  ]
  const { liberal = 0, fascist = 0 } = game.policies.board ?? {}
  writePowerCache(
    powerCacheKey("policyPeek", gameCode, liberal + fascist),
    "fascist,fascist,liberal",
  )

  const shown: Writable<GameData> = writable(game)
  setContext("gameData", shown)
  setContext("reactions", previewReactions(game, query))

  const STEPS: GameSubStatus[] = [
    "legislativeSession_presidentDiscardingPolicy",
    "legislativeSession_chancellorDiscardingPolicy",
    "legislativeSession_sessionEndedWithPolicyEnactment",
  ]
  const STEP_MS: number = 3000
  let step: number = 0

  function showStep() {
    const { policies, currentSession, ...rest }: GameData = previewGame(
      STEPS[step % STEPS.length],
      query,
    )
    const isEnacted: boolean = step % STEPS.length === STEPS.length - 1
    const board: { liberal: number; fascist: number } = {
      liberal,
      fascist: fascist + (isEnacted ? 1 : 0),
    }
    shown.set({
      ...rest,
      currentSession: currentSession && { ...currentSession, enactedPolicy: "fascist" },
      policies: { ...policies, board },
      rev: step++,
    })
  }
  if (query.has("moves")) {
    showStep()
    const mover: ReturnType<typeof setInterval> = setInterval(showStep, STEP_MS)
    onDestroy(() => clearInterval(mover))
  }

  setContext("contentOverflow", writable(false))
  setContext("contentShiftRight", writable(false))
</script>

<div class="w-full h-dvh"><Gameplay /></div>
