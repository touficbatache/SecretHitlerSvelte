<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import PaperBack from "$lib/components/PaperBack.svelte"
  import type { Player } from "$lib/player"
  import { roleCardClass } from "$lib/role_art"

  export let player: Player | undefined
</script>

<PaperBack
  classes="w-full"
  contentClasses="flex justify-center gap-6 px-10 py-2"
  backgroundColor={player?.role === "liberal" ? "#0091b3" : "#d60d00"}
>
  <div class="flex">
    <div
      class="z-10 rounded-sm h-10 aspect-[7/10] bg-contain bg-center -rotate-[15deg] {roleCardClass(
        player?.assetReference,
      )}"
    />
    <div
      class="rounded-sm h-10 aspect-[7/10] bg-contain bg-center rotate-[15deg] -ml-3"
      class:bg-card-membership-liberal={player?.membership === "liberal"}
      class:bg-card-membership-fascist={player?.membership === "fascist"}
    />
  </div>
  <div class="flex flex-col">
    <h3 class="font-eskapade_fraktur text-4xl uppercase">{player?.role}</h3>
  </div>
</PaperBack>
