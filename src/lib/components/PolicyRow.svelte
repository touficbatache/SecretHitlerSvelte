<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  /**
   * The cards to choose from, side by side. An alternative to Deck.svelte, which keeps them in a
   * pile to swipe through.
   *
   * They start as a face-down pile. It opens, then the top card, the one under it, and so on turn
   * over into a row, from left to right. Once they are all there, each one's place in the pile is
   * written below it.
   */
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import PolicyCard from "$lib/components/PolicyCard.svelte"
  import { cardCaptions } from "$lib/discard"
  import { createTimers, type Timers } from "$lib/timers"

  /** From the top of the pile. */
  export let cards: string[]
  /** Shows the row at once, for a player who has already seen it open. */
  export let isDealt: boolean = false

  const PILE_MS: number = 450
  const OPENING_MS: number = 450
  const CARD_MS: number = 420

  const dispatch: EventDispatcher<{ select: number }> = createEventDispatcher<{ select: number }>()
  const timers: Timers = createTimers()

  const startsDealt: boolean = isDealt || matchMedia("(prefers-reduced-motion: reduce)").matches
  let isOpen: boolean = startsDealt
  let dealtCount: number = startsDealt ? cards.length : 0
  // The row is complete, so a card can be chosen
  let isCaptioned: boolean = startsDealt

  $: captions = cardCaptions(cards.length)
  $: middle = (cards.length - 1) / 2

  onMount(async () => {
    if (startsDealt) return
    await timers.sleep(PILE_MS)
    isOpen = true
    await timers.sleep(OPENING_MS)
    while (dealtCount < cards.length) {
      dealtCount++
      await timers.sleep(CARD_MS)
    }
    isCaptioned = true
  })
</script>

<ol class="flex justify-center gap-[--gap]" style="--gap: 0.75rem; --card-ms: {CARD_MS}ms">
  {#each cards as card, index}
    <li
      class="slot w-[min(6rem,22.5vw)] md:w-28"
      class:open={isOpen}
      class:dealt={index < dealtCount}
      style="--to-pile: {middle - index}; --depth: {index}; z-index: {cards.length - index}"
    >
      <button
        aria-label="Discard the {captions[index].toLowerCase()}, a {card} policy"
        class="group block w-full rounded-[6.5%] transition-transform duration-200 [@media(hover:hover)]:enabled:hover:-translate-y-2 [@media(hover:hover)]:enabled:active:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        disabled={!isCaptioned}
        on:click={() => dispatch("select", index)}
      >
        <div class="card">
          <div class="face"><PolicyCard policy={card} /></div>
          <div class="face back" />
        </div>
      </button>
      <span
        class="block mt-3 text-sm text-center transition-opacity duration-300"
        class:opacity-0={!isCaptioned}
        aria-hidden="true"
      >
        {captions[index]}
      </span>
    </li>
  {/each}
</ol>

<style lang="postcss">
  /* Each card has its place in the row. Until it is dealt, it is moved back to the pile, in the
     middle, the deeper cards showing a little below the ones on top of them */
  .slot {
    --pile-x: calc(var(--to-pile) * (100% + var(--gap)));
    perspective: 1000px;
    transform: translate(calc(var(--pile-x) + var(--depth) * 2px), calc(var(--depth) * 4px));
    transition: transform var(--card-ms) cubic-bezier(0.3, 0, 0.2, 1);
  }

  .slot.open:not(.dealt) {
    transform: translate(
        calc(var(--pile-x) - var(--to-pile) * 1.1rem),
        calc(var(--to-pile) * var(--to-pile) * 0.3rem)
      )
      rotate(calc(var(--to-pile) * -9deg));
  }

  .slot.dealt {
    transform: none;
  }

  .card {
    position: relative;
    transform-style: preserve-3d;
    transform: rotateY(180deg);
    transition: transform var(--card-ms) cubic-bezier(0.3, 0, 0.2, 1);
  }

  .dealt .card {
    transform: none;
  }

  .face {
    -webkit-backface-visibility: hidden;
    backface-visibility: hidden;
  }

  .back {
    @apply absolute inset-0 rounded-[6.5%] bg-[url(/policy_backcover.png)] bg-cover bg-center;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
    transform: rotateY(180deg);
  }
</style>
