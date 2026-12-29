<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import { quartOut } from "svelte/easing"
  import { fly } from "svelte/transition"

  import CountDown from "$lib/components/CountDown.svelte"
  import PolicyCard from "$lib/components/PolicyCard.svelte"
  import type { Moment } from "$lib/moments"

  export let moment: Moment
  /** When the pause it is shown for ends (server time), if there is one. */
  export let until: number | undefined = undefined
</script>

<!-- Clicks go through it: the window under it may already be waiting for this player -->
<div
  class="pointer-events-none flex items-center gap-3 px-4 py-2 shadow-frame bg-[#141414] border-2 rounded-lg"
  class:border-blue-liberal={moment.policy === "liberal"}
  class:border-red-fascist={moment.policy === "fascist"}
  class:border-sh-beige-dark={moment.policy === undefined}
  role="status"
  transition:fly={{ y: -20, duration: 300, easing: quartOut }}
>
  {#if moment.policy !== undefined}
    <div class="w-7 shrink-0"><PolicyCard policy={moment.policy} /></div>
  {/if}
  <span class="text-center [text-wrap:balance]">{moment.text}</span>
  {#if until !== undefined}
    <CountDown
      classContainer="relative shrink-0 w-4 h-8"
      classNumber="absolute inset-0 text-center text-2xl"
      {until}
    />
  {/if}
</div>
