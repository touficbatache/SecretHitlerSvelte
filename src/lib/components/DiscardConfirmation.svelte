<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PolicyCard from "$lib/components/PolicyCard.svelte"
  import { type DiscardOutcome, discardQuestion } from "$lib/discard"

  export let hand: string[]
  /** Which card of the hand goes. */
  export let discardedIndex: number
  export let outcome: DiscardOutcome
  /** The answer is on its way to the server. */
  export let sending: boolean = false

  const dispatch: EventDispatcher<{ confirm: null; back: null }> = createEventDispatcher<{
    confirm: null
    back: null
  }>()
</script>

<div class="flex flex-col items-center gap-8">
  <p class="flex flex-col gap-3 max-w-xs text-center [text-wrap:balance]">
    <span>{discardQuestion(hand, discardedIndex, outcome)}</span>
    <span class="text-2xl font-futura">Are you sure?</span>
  </p>
  <div class="flex items-start justify-center gap-8 md:gap-12">
    <div class="flex flex-col items-center gap-3">
      <div class="w-[min(5rem,20vw)] md:w-24 opacity-40 grayscale-[50%]">
        <PolicyCard policy={hand[discardedIndex]} />
      </div>
      <span class="text-sm">Discard</span>
    </div>
    <div class="flex flex-col items-center gap-3">
      <div class="flex gap-3">
        {#each hand.filter((_, index) => index !== discardedIndex) as policy}
          <div class="w-[min(5rem,20vw)] md:w-24"><PolicyCard {policy} /></div>
        {/each}
      </div>
      <span class="text-sm">{outcome === "enact" ? "Enact" : "Pass"}</span>
    </div>
  </div>
  <div class="flex gap-4">
    <PlayfulButton enabled={!sending} on:click={() => dispatch("back")} size="small">
      Back
    </PlayfulButton>
    <PlayfulButton enabled={!sending} on:click={() => dispatch("confirm")} size="small">
      Yes
    </PlayfulButton>
  </div>
</div>
