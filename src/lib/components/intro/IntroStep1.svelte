<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import type { Player } from "$lib/player"
  import { portraitClass } from "$lib/role_art"

  export let player: Player | undefined
</script>

<div class="w-full flex flex-col md:flex-row md:justify-center md:items-center gap-16">
  <div class="flex flex-col items-center">
    <span class="font-futura text-lg uppercase tracking-widest">Your secret role</span>
    <h3 class="font-eskapade_fraktur text-6xl uppercase">{player?.role}</h3>
  </div>

  <div class="w-full md:w-48 px-16 md:p-0">
    <div
      class="w-full aspect-square bg-contain bg-center rounded-full border-[6px] border-sh-beige {portraitClass(
        player?.assetReference,
      )}"
    />
  </div>
</div>

<div class="w-full text-center text-xl">
  {#if player?.role === "liberal"}
    You have a majority, but you don't know for sure who anyone is
  {:else}
    You must resort to secrecy and sabotage to accomplish your goals
  {/if}
</div>
