<script lang="ts">
  /**
   * The window of a player who discards, in two pages: the cards to choose from (the slot), then
   * the question. The slot gets `choose`, to call with the index of the card, and `isReturning`,
   * true once the player has already been to the second page. In the new look, it also gets the
   * chosen card, `goBack` and `confirm`: the slot shows both pages.
   */
  import { createEventDispatcher, type EventDispatcher, tick } from "svelte"
  import { cubicIn, cubicOut } from "svelte/easing"
  import { fly } from "svelte/transition"

  import DiscardConfirmation from "$lib/components/DiscardConfirmation.svelte"
  import type { DiscardOutcome } from "$lib/discard"
  import { usesNewLook } from "$lib/new_look"

  export let hand: string[] | undefined
  export let outcome: DiscardOutcome
  /** This player's move is on its way to the server. */
  export let sending: boolean

  const isNewLook: boolean = usesNewLook()

  const PAGE_MS: number = 220
  const PAGE_SHIFT_PX: number = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 60

  /** `turn`: the player went to the other page, so what they were doing there no longer counts. */
  const dispatch: EventDispatcher<{ discard: string; turn: null }> = createEventDispatcher<{
    discard: string
    turn: null
  }>()

  let chosenIndex: number | undefined
  let isReturning: boolean = false
  // The page that arrives is there before it can be seen: until it can, it ignores taps, or the
  // second tap of a double tap on a card could land on "Yes"
  let isTurning: boolean = false
  // The window keeps the height of the first page, so it doesn't jump. On a large screen, where the
  // second one is the taller, there is room for it from the start
  let firstPageHeight: number = 0

  function choose(index: number) {
    if (sending) return
    chosenIndex = index
    isReturning = true
    isTurning = true
    dispatch("turn")
  }

  function goBack() {
    chosenIndex = undefined
    isTurning = true
    dispatch("turn")
  }

  function confirm() {
    if (hand === undefined || chosenIndex === undefined) return
    dispatch("discard", hand[chosenIndex])
  }

  /** The new look has one page: the cards stay where they are, and only the words change. */
  function chooseInPlace(index: number) {
    if (sending || chosenIndex !== undefined) return
    chosenIndex = index
    dispatch("turn")
  }

  function goBackInPlace() {
    chosenIndex = undefined
    dispatch("turn")
  }

  /** For keyboards and screen readers: what was focused is gone with its page. */
  async function endTurn({ currentTarget }: { currentTarget: HTMLElement }) {
    isTurning = false
    await tick()
    currentTarget.focus({ preventScroll: true })
  }
</script>

{#if isNewLook}
  <slot choose={chooseInPlace} {chosenIndex} {confirm} goBack={goBackInPlace} {isReturning} />
{:else}
  <!-- One page leaves, then the other arrives, in the same place -->
  <div
    class="grid items-center [&>*]:[grid-area:1/1]"
    class:md:!min-h-[24.5rem]={hand !== undefined}
    style:min-height="{firstPageHeight}px"
  >
    {#if chosenIndex === undefined || hand === undefined}
      <div
        bind:clientHeight={firstPageHeight}
        class="outline-none"
        inert={isTurning}
        on:introend={endTurn}
        tabindex="-1"
        in:fly={{ x: -PAGE_SHIFT_PX, duration: PAGE_MS, delay: PAGE_MS, easing: cubicOut }}
        out:fly={{ x: -PAGE_SHIFT_PX, duration: PAGE_MS, easing: cubicIn }}
      >
        <slot {choose} {chosenIndex} {confirm} {goBack} {isReturning} />
      </div>
    {:else}
      <div
        class="flex justify-center outline-none"
        inert={isTurning}
        on:introend={endTurn}
        tabindex="-1"
        in:fly={{ x: PAGE_SHIFT_PX, duration: PAGE_MS, delay: PAGE_MS, easing: cubicOut }}
        out:fly={{ x: PAGE_SHIFT_PX, duration: PAGE_MS, easing: cubicIn }}
      >
        <DiscardConfirmation
          discardedIndex={chosenIndex}
          {hand}
          on:back={goBack}
          on:confirm={confirm}
          {outcome}
          {sending}
        />
      </div>
    {/if}
  </div>
{/if}
