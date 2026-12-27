<script lang="ts">
  /** The game's real page, with a made-up game: /design/gameplay?phase=election_voting */
  import { setContext } from "svelte"
  import { readable, writable } from "svelte/store"

  import Gameplay from "../../../../routes/gameplay/+page.svelte"

  import { page } from "$app/stores"
  import { previewGame } from "$lib/design/screens/previews/table_game"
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

  setContext("gameData", readable(game))
  setContext("contentOverflow", writable(false))
  setContext("contentShiftRight", writable(false))
</script>

<div class="w-full h-dvh"><Gameplay /></div>
