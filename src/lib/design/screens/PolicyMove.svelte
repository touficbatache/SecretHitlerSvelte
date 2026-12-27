<script lang="ts">
  /**
   * The President looks at the next three policies. PresidentialPowerPolicyPeek.svelte says what is
   * written, and what the buttons do.
   */
  import { onMount } from "svelte"

  import type { CardKind } from "$lib/design/Card.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import MoveWindow from "$lib/design/screens/MoveWindow.svelte"
  import TurningCard from "$lib/design/TurningCard.svelte"
  import { cardCaptions } from "$lib/discard"
  import type { Player, PlayerMembership } from "$lib/player"
  import { createTimers, type Timers } from "$lib/timers"

  export let team: PlayerMembership | undefined = undefined
  export let heading: string | undefined = undefined
  export let president: Player | undefined = undefined
  export let visibleRolePlayerIds: readonly string[] = []

  export let title: string
  /** From the top of the pile. An empty text is a card this player may not see. */
  export let cards: readonly string[]
  /** Says where each card was in the pile. */
  export let hasCaptions: boolean = false
  /** One card after the other, to swipe through. */
  export let isSwiped: boolean = false
  /** What went wrong. */
  export let error: string | undefined = undefined

  const CARD_MS: number = 420
  const timers: Timers = createTimers()

  // The cards turn over one by one, from the top of the pile
  let turnedCount: number = 0

  $: captions = cardCaptions(cards.length)
  $: isDealt = turnedCount >= cards.length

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

  function kindOf(card: string): CardKind {
    return card === "liberal" || card === "fascist" ? `policy-${card}` : "policy-back"
  }
</script>

<MoveWindow {heading} on:minimize {president} {team} {visibleRolePlayerIds}>
  <h2 aria-live="polite" class="e ts">{title}</h2>

  {#if cards.length === 0}
    <div class="empty">
      {#if error === undefined}<Icon name="spinner" size={44} />{/if}
    </div>
  {:else}
    <!-- Safari doesn't call a list without bullets a list -->
    <ol class="hand" class:swiped={isSwiped} role="list" style="--n: {cards.length}">
      {#each cards as card, index}
        <li>
          <TurningCard isOpen={index < turnedCount} kind={kindOf(card)} width="var(--C)" />
          {#if hasCaptions}
            <span class="ts" class:shown={isDealt}>{captions[index]}</span>
          {/if}
        </li>
      {/each}
    </ol>
  {/if}
  {#if error !== undefined}<p class="error ts" role="alert">{error}</p>{/if}

  <div class="note ts"><slot name="note" /></div>

  <slot name="actions" slot="actions" />
</MoveWindow>

<style>
  h2 {
    display: grid;
    align-content: center;
    min-height: 84px;
    margin: 0;
    color: var(--amber);
    font-size: min(30px, 7.8vw);
    text-wrap: balance;
  }
  .error {
    margin: 0;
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
    h2 {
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
