<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import Icon from "@iconify/svelte"
  import { onDestroy } from "svelte"
  import { quartOut } from "svelte/easing"
  import type { Readable } from "svelte/store"
  import { fly } from "svelte/transition"

  import { browser } from "$app/environment"
  import { nameInText } from "$lib/nickname"
  import { type OfflineWatch, watchOffline } from "$lib/offline"
  import type { Player } from "$lib/player"

  /** The players the game is waiting on. Those offline for longer than the grace period are shown. */
  export let players: Player[] = []
  /** Ignores short drops, such as a page reload or a network switch. */
  export let gracePeriodMs: number = 5000

  const watch: OfflineWatch = watchOffline(gracePeriodMs)
  const shownPlayers: Readable<readonly Player[]> = watch.away

  $: if (browser) watch.follow(players)

  function waitingText(players: readonly Player[]): string {
    const who: string =
      players.length <= 2
        ? players.map((player) => nameInText(player.name)).join(" and ")
        : `${players.length} players`
    return `Waiting for ${who} to reconnect…`
  }

  onDestroy(watch.stop)
</script>

{#if $shownPlayers.length > 0}
  <div
    class="pointer-events-none absolute inset-x-6 top-20 md:top-6 z-max flex justify-center"
    role="status"
    transition:fly={{ y: -20, duration: 300, easing: quartOut }}
  >
    <div
      class="flex items-center gap-3 px-4 py-2 shadow-frame bg-[#141414] border-2 border-sh-yellow-500 rounded-lg"
    >
      <Icon class="text-xl animate-[rotator_1.4s_step-end_infinite]" icon="fa:spinner" />
      <span>{waitingText($shownPlayers)}</span>
    </div>
  </div>
{/if}
