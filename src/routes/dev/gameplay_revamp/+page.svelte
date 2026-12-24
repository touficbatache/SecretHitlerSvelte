<script lang="ts">
  import { Canvas } from "@threlte/core"

  import GameplayScene from "$lib/components/GameplayScene.svelte"
  import type { GameDataPolicies } from "$lib/game_data"

  const dummyPolicies: GameDataPolicies = {
    board: { liberal: 2, fascist: 3 },
    drawPileCount: 9,
    discardPileCount: 3,
  }
</script>

<Canvas>
  <!--  <Theatre>-->
  <GameplayScene policies={dummyPolicies} />
  <!--  </Theatre>-->
</Canvas>
