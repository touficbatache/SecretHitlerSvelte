<script lang="ts">
  /**
   * The policies in somebody's hand: the President or the Chancellor discards one, the Chancellor
   * asks for a veto, or the President looks at the next three. The components of the same names in
   * components/ say what is written, and what the buttons do.
   */
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import type { CardKind } from "$lib/design/Card.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import MoveWindow from "$lib/design/screens/MoveWindow.svelte"
  import TurningCard from "$lib/design/TurningCard.svelte"
  import { cardCaptions, type DiscardOutcome, discardQuestion } from "$lib/discard"
  import type { Player, PlayerMembership } from "$lib/player"
  import { createTimers, type Timers } from "$lib/timers"

  export let team: PlayerMembership | undefined = undefined
  export let heading: string | undefined = undefined
  export let president: Player | undefined = undefined
  export let chancellor: Player | undefined = undefined
  export let visibleRolePlayerIds: readonly string[] = []

  export let title: string
  export let text: string = ""
  /** From the top of the pile. An empty text is a card this player may not see. */
  export let cards: readonly string[]
  /** Says where each card was in the pile. */
  export let hasCaptions: boolean = false
  /** A card can be chosen. */
  export let canChoose: boolean = false
  /** The card that goes, while the player is asked whether they are sure. */
  export let chosenIndex: number | undefined = undefined
  export let outcome: DiscardOutcome = "pass"
  /** One card after the other, to swipe through. */
  export let isSwiped: boolean = false
  /** This player's move is on its way to the server. */
  export let sending: boolean = false
  /** What went wrong. */
  export let error: string | undefined = undefined

  const CARD_MS: number = 420
  /** "Yes" is there at once: until then, it could take the second tap of a double tap on a card. */
  const DOUBLE_TAP_MS: number = 440

  const dispatch: EventDispatcher<{
    choose: number
    back: null
    confirm: null
    minimize: null
  }> = createEventDispatcher<{
    choose: number
    back: null
    confirm: null
    minimize: null
  }>()
  const timers: Timers = createTimers()

  let question: HTMLElement | undefined
  // The cards turn over one by one, from the top of the pile
  let turnedCount: number = 0
  let isTooSoon: boolean = false

  $: isAsking = chosenIndex !== undefined
  $: captions = cardCaptions(cards.length)
  $: isDealt = turnedCount >= cards.length
  // For keyboards and screen readers: the card that was pressed can't be pressed any more
  $: if (isAsking) question?.focus({ preventScroll: true })
  $: waitForDoubleTap(isAsking)

  onMount(async () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      turnedCount = 3
      return
    }
    while (turnedCount < 3) {
      await timers.sleep(CARD_MS)
      turnedCount++
    }
  })

  async function waitForDoubleTap(isAsking: boolean) {
    isTooSoon = isAsking
    await timers.sleep(DOUBLE_TAP_MS)
    isTooSoon = false
  }

  function kindOf(card: string): CardKind {
    return card === "liberal" || card === "fascist" ? `policy-${card}` : "policy-back"
  }

  function caption(index: number, chosenIndex: number | undefined): string {
    if (chosenIndex === undefined) return captions[index]
    if (index === chosenIndex) return "Discard"
    return outcome === "enact" ? "Enact" : "Pass"
  }
</script>

<MoveWindow {chancellor} {heading} on:minimize {president} {team} {visibleRolePlayerIds}>
  <div aria-live="polite" bind:this={question} class="words" tabindex="-1">
    {#if chosenIndex !== undefined}
      <p class="ts">{discardQuestion(cards, chosenIndex, outcome)}</p>
      <h2 class="e ts">Are you sure?</h2>
    {:else}
      <h2 class="e ts">{title}</h2>
      {#if text !== ""}<p class="ts">{text}</p>{/if}
    {/if}
  </div>

  {#if cards.length === 0}
    <div class="empty">
      {#if error === undefined}<Icon name="spinner" size={44} />{/if}
    </div>
  {:else}
    <!-- Safari doesn't call a list without bullets a list -->
    <ol
      class="hand"
      class:asking={isAsking}
      class:swiped={isSwiped}
      role="list"
      style="--n: {cards.length}"
    >
      {#each cards as card, index}
        <li class:gone={index === chosenIndex} class:kept={isAsking && index !== chosenIndex}>
          {#if canChoose}
            <button
              aria-label="Discard the {captions[index].toLowerCase()}, a {card} policy"
              disabled={!isDealt || isAsking || sending}
              on:click={() => dispatch("choose", index)}
              type="button"
            >
              <TurningCard isOpen={index < turnedCount} kind={kindOf(card)} width="var(--C)" />
            </button>
          {:else}
            <TurningCard isOpen={index < turnedCount} kind={kindOf(card)} width="var(--C)" />
          {/if}
          {#if hasCaptions}
            <span aria-hidden={canChoose && !isAsking} class="ts" class:shown={isDealt}>
              {caption(index, chosenIndex)}
            </span>
          {/if}
        </li>
      {/each}
    </ol>
  {/if}
  {#if error !== undefined}<p class="error ts" role="alert">{error}</p>{/if}

  {#if !isAsking}<div class="note ts"><slot name="note" /></div>{/if}

  <svelte:fragment slot="actions">
    {#if isAsking}
      <button class="btn dark" disabled={sending} on:click={() => dispatch("back")} type="button">
        <span class="e">Back</span>
      </button>
      <button
        class="btn green"
        class:busy={sending}
        class:too-soon={isTooSoon}
        disabled={sending}
        on:click={() => dispatch("confirm")}
        type="button"
      >
        <span class="e">Yes</span>
      </button>
    {:else}
      <slot name="actions" />
    {/if}
  </svelte:fragment>
</MoveWindow>

<style>
  h2,
  p {
    margin: 0;
  }
  .too-soon {
    pointer-events: none;
  }
  .words {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    min-height: 84px;
    outline: none;
    font-size: 17px;
    line-height: 22px;
    text-wrap: balance;
  }
  h2 {
    color: var(--amber);
    font-size: min(30px, 7.8vw);
  }

  /* --C is the width of a card: what the screen and its height leave */
  .hand {
    --C: min(118px, 26.5vw, 100dvh * 0.17);
    display: flex;
    justify-content: center;
    gap: calc(var(--C) * 0.16);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex-direction: column;
    gap: 12px;
    font-size: 14px;
    line-height: 18px;
  }
  /* three cards: the one in the middle is higher */
  .hand:not(.swiped) > li:nth-child(odd) {
    margin-top: 20px;
  }
  li > button {
    display: block;
    border-radius: 6.5%;
    transition: transform 0.14s ease-out;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }
  @media (hover: hover) {
    li > button:enabled:hover {
      transform: translateY(-8px);
    }
  }
  li > button:enabled:active {
    transform: translateY(2px);
  }
  li > button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 4px;
  }
  .gone > button {
    transform: scale(0.93);
    filter: brightness(0.5);
  }
  .kept {
    --glow: 0 0 0 2px #ffe6a6, 0 0 14px 4px rgba(255, 214, 130, 0.55);
  }
  li > span {
    opacity: 0;
    transition: opacity 0.3s;
  }
  li > span.shown {
    opacity: 1;
  }

  /* The next three policies: one in the middle, and the edge of the next one says there is more */
  .swiped {
    --C: min(170px, 44vw, 100dvh * 0.22);
    justify-content: flex-start;
    gap: 26px;
    align-self: stretch;
    margin-inline: calc(-1 * var(--side));
    padding: 6px calc(50% - var(--C) / 2) 16px;
    box-sizing: border-box;
    overflow: auto hidden;
    scroll-snap-type: x mandatory;
  }
  /* a mouse needs the bar to scroll */
  @media (pointer: coarse) {
    .swiped {
      scrollbar-width: none;
    }
    .swiped::-webkit-scrollbar {
      display: none;
    }
  }
  .swiped > li {
    flex: none;
    scroll-snap-align: center;
  }

  .empty {
    display: grid;
    place-items: center;
    height: 22dvh;
  }
  .note {
    max-width: 330px;
    color: var(--sand);
    font-size: 14px;
    line-height: 20px;
    text-wrap: balance;
  }
  .note:empty {
    display: none;
  }

  @media (max-height: 620px) {
    .words {
      min-height: 60px;
    }
    .hand:not(.swiped) {
      --C: min(26.5vw, 100dvh * 0.15);
    }
  }

  @media (min-width: 900px) and (orientation: landscape) {
    h2 {
      font-size: 28px;
    }
    /* the panel has room for the three cards, and a mouse can't swipe */
    .hand.hand {
      --C: min(112px, 7.6vw, 100dvh * 0.17);
      justify-content: center;
      gap: calc(var(--C) * 0.16);
      margin-inline: 0;
      padding: 0;
      overflow: visible;
    }
  }
</style>
