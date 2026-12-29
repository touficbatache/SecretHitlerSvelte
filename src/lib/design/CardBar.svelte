<script lang="ts">
  /**
   * The bar at the bottom of the screen while a government holds policies, or while the President uses
   * a power that shows them cards: the cards, and what the player who looks has to do with them. For everybody else, who is playing and the backs of their
   * cards. The boards stay in sight above it, with the two piles. On a computer, it is the panel on
   * the right.
   */
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import CountDown from "$lib/components/CountDown.svelte"
  import BarActor from "$lib/design/BarActor.svelte"
  import BarText from "$lib/design/BarText.svelte"
  import type { CardKind } from "$lib/design/Card.svelte"
  import type { Character } from "$lib/design/characters"
  import Icon from "$lib/design/Icon.svelte"
  import type { MoveWords, OwnMoveWords } from "$lib/design/move_words"
  import { deal, flyToPile, putBack, sweep, turnOver } from "$lib/design/moves"
  import TurningCard from "$lib/design/TurningCard.svelte"
  import { cardCaptions } from "$lib/discard"
  import { fitWidth } from "$lib/fit_width"
  import type { Player, PlayerMembership } from "$lib/player"

  /** The team of the player who looks. Left out for a spectator. */
  export let team: PlayerMembership | undefined = undefined
  export let says: MoveWords | OwnMoveWords
  /** Who is playing, unless this is their screen. */
  export let actor: Player | undefined = undefined
  export let actorPlate: "President" | "Chancellor" = "President"
  /** Left out when the player who looks may not know who it is. */
  export let actorCharacter: Character | undefined = undefined
  /** What the cards are. */
  export let label: string = "Policies"
  /**
   * From the top of the pile: "liberal", "fascist", or an empty text for a policy this player may not
   * see. A membership card is said in full: "member-liberal".
   */
  export let cards: readonly string[]
  /** Under the cards. */
  export let captions: readonly string[] = []
  /** The card that would be discarded. */
  export let discarded: number | undefined = undefined
  /** Both cards would go. */
  export let isVeto: boolean = false
  /** What went wrong. */
  export let error: string | undefined = undefined
  /** When the pause after this move ends (server time), if the game is in it. */
  export let pauseEndsAt: number | undefined = undefined
  /** The cards go back to the draw pile. */
  export let areBack: boolean = false
  /** The move is on its way. */
  export let isSending: boolean = false

  const dispatch: EventDispatcher<{ confirm: number; info: null; leave: null; pick: number }> =
    createEventDispatcher<{ confirm: number; info: null; leave: null; pick: number }>()

  let bar: HTMLElement
  let turningCards: (HTMLElement | undefined)[] = []
  let hasDealt: boolean = false
  let isMounted: boolean = false
  /** The card on its way to the pile: it isn't in the hand any more. It is back if the move fails. */
  let flown: number | undefined
  let isEmpty: boolean = false

  $: ownMove = "picks" in says ? says : undefined
  $: places = cardCaptions(cards.length)
  $: gone = cards.map((_, index) => isVeto || index === discarded)
  // The card that the player tapped says what happens to it
  $: tagged = gone.map(
    (isGone) => isVeto || (discarded !== undefined && isGone === (ownMove?.picks === "discard")),
  )
  $: colour = team === undefined ? "" : team === "liberal" ? "blue" : "red"
  $: if (!isSending && flown !== undefined) takeBack()
  $: if (isMounted && !hasDealt && cards.length > 0) dealCards()
  $: if (isMounted && areBack && !isEmpty) returnCards()

  onMount(() => {
    isMounted = true
  })

  function pile(name: "Draw" | "Discard"): HTMLElement | null {
    return bar.closest("main")?.querySelector<HTMLElement>(`[data-pile="${name}"]`) ?? null
  }

  /** The move failed: the card is in the hand again. */
  function takeBack() {
    flown = undefined
    sweep()
  }

  function cardsInHand(): HTMLElement[] {
    return turningCards.filter((card): card is HTMLElement => card !== undefined)
  }

  async function returnCards() {
    const to: HTMLElement | null = pile("Draw")
    // Those who come once it is done don't see it
    if (hasDealt && to !== null) await putBack(cardsInHand(), to)
    isEmpty = true
  }

  /** The President draws from the pile. The Chancellor's cards come from the President. */
  function dealCards() {
    if (areBack) return
    hasDealt = true
    const from: HTMLElement | null = pile("Draw")
    const dealt: HTMLElement[] = cardsInHand()
    if (from !== null && cards.length === 3) deal(dealt, from)
    else if (ownMove === undefined && !isVeto && !kindOf(cards[0]).endsWith("back")) turnOver(dealt)
  }

  function kindOf(card: string): CardKind {
    if (card.startsWith("member-")) return card as CardKind
    return card === "liberal" || card === "fascist" ? `policy-${card}` : "policy-back"
  }

  /** The index of the card that goes, when the player taps this one. */
  function discardedBy(index: number): number {
    return ownMove?.picks === "enact" ? cards.length - 1 - index : index
  }

  function pick(index: number) {
    if (!isSending) dispatch("pick", discardedBy(index))
  }

  function confirm() {
    if (discarded === undefined) return
    const card: HTMLElement | undefined = turningCards[discarded]
    const to: HTMLElement | null = pile("Discard")
    dispatch("confirm", discarded)
    if (card !== undefined && to !== null) {
      flyToPile(card, to)
      flown = discarded
    }
  }
</script>

<section
  aria-label={label}
  bind:this={bar}
  class="picking strip {colour}"
  class:dotted={team === undefined}
  class:own-move={actor === undefined}
  class:waits={actor !== undefined && !isVeto}
  style="--rows: 1"
>
  <header>
    <button
      aria-label="Game info"
      class="stamp {colour}"
      on:click={() => dispatch("info")}
      type="button"
    >
      <Icon name="info" />
    </button>
    <div aria-live="polite">
      {#if actor !== undefined}
        <BarActor character={actorCharacter} plate={actorPlate} player={actor} />
      {/if}
      <h2 class="e ts" dir="auto" use:fitWidth={says.title}>{says.title}</h2>
      <BarText {actor} text={says.text} />
    </div>
    <button
      aria-label={team === undefined ? "Stop watching" : "Leave for now"}
      class="stamp {colour}"
      on:click={() => dispatch("leave")}
      title={team === undefined ? "Stop watching" : "Leave for now"}
      type="button"
    >
      <Icon name="leave" />
    </button>
  </header>

  {#if cards.length === 0}
    <div class="empty">
      {#if error === undefined && !areBack}<Icon name="spinner" size={44} />{/if}
    </div>
  {:else}
    <!-- Safari doesn't call a list without bullets a list -->
    <ol class="hand" class:chosen={discarded !== undefined} role="list">
      {#each cards as card, index}
        <li
          class:flown={isEmpty || index === flown}
          class:gone={gone[index]}
          class:kept={!gone[index]}
        >
          <div class="place">
            {#if ownMove !== undefined}
              <button
                aria-label="{ownMove.picks === 'enact' ? 'Enact' : 'Discard'} the {places[
                  index
                ].toLowerCase()}, a {card} policy"
                aria-pressed={discarded !== undefined && tagged[index]}
                disabled={isSending}
                on:click={() => pick(index)}
                type="button"
              >
                <TurningCard
                  bind:element={turningCards[index]}
                  kind={kindOf(card)}
                  width="var(--C)"
                />
              </button>
            {:else}
              <TurningCard
                bind:element={turningCards[index]}
                kind={kindOf(card)}
                width="var(--C)"
              />
            {/if}
            {#if tagged[index]}
              <span
                aria-hidden="true"
                class="tag {ownMove?.picks === 'enact' && !isVeto ? 'gold' : 'grey'}"
                >{ownMove?.picks === "enact" && !isVeto ? "ENACT" : "DISCARD"}</span
              >
            {/if}
          </div>
          {#if captions[index] !== undefined}<span class="caption ts">{captions[index]}</span>{/if}
        </li>
      {/each}
    </ol>
  {/if}

  {#if says.note !== undefined}<p class="note ts">{says.note}</p>{/if}
  {#if error !== undefined}<p class="note error ts" role="alert">{error}</p>{/if}

  {#if ownMove !== undefined || $$slots.actions}
    <div class="acts">
      <!-- The move is done: how long until the next one takes the place of the button -->
      {#if pauseEndsAt === undefined || actor !== undefined}
        <slot name="actions" />
      {:else}
        <CountDown classContainer="pause" classNumber="number" isStill until={pauseEndsAt} />
      {/if}
      {#if ownMove !== undefined}
        <button
          class="btn mint"
          class:busy={isSending}
          disabled={discarded === undefined || isSending}
          on:click={confirm}
          type="button"
        >
          <span class="e">{ownMove.picks === "enact" ? "Enact" : "Discard"}</span>
        </button>
      {/if}
    </div>
  {/if}
  {#if pauseEndsAt !== undefined && actor !== undefined}
    <CountDown classContainer="pause aside" classNumber="number" isStill until={pauseEndsAt} />
  {/if}
</section>

<style>
  /* --C is the width of a card: --g goes from 0 on the shortest phones to 1px (see picking.css) */
  .picking {
    --C: min((var(--W) - 70px) / 3.3, 74px + 25 * var(--g));
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .picking > header {
    align-self: stretch;
    height: auto;
  }
  .own-move h2 {
    line-height: calc(44px + 2 * var(--g));
  }
  .own-move :global(.question) {
    margin-top: calc(7px + var(--g));
    font-size: min(14px + 2 * var(--g), var(--W) * 0.0385);
    line-height: 1.2;
  }
  .hand {
    display: flex;
    justify-content: center;
    gap: calc(var(--C) * 0.16);
    margin: calc(10px + 8 * var(--g)) 0 calc(13px + 3 * var(--g));
    padding: 0;
    list-style: none;
  }
  li {
    transition: filter 0.2s ease-out, transform 0.2s ease-out;
  }
  .place > button {
    display: block;
    border-radius: 6.5%;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }
  .place > button:disabled {
    cursor: default;
  }
  .place > button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 4px;
  }
  /* Only the card moves, not the button around it: with the mouse near an edge, the button would leave
     it, then come back, again and again */
  .place > button > :global(*) {
    transition: transform 0.2s ease-out, filter 0.2s ease-out;
  }
  @media (hover: hover) {
    .place > button:enabled:hover > :global(*) {
      transform: translateY(-8px);
    }
    .place > button:enabled:hover + .tag {
      translate: 0 -8px;
    }
    /* It is 5px higher already, and the text is just above */
    .chosen > .kept button:enabled:hover > :global(*) {
      transform: translateY(-3px);
    }
    .chosen > .kept button:enabled:hover + .tag {
      translate: 0 -3px;
    }
  }
  .place > button:enabled:active > :global(*) {
    transform: translateY(1px);
  }
  .chosen > .gone button > :global(*) {
    filter: brightness(0.5);
  }
  .chosen > .kept {
    --glow: 0 0 0 2px #ffe6a6, 0 0 14px 4px rgba(255, 214, 130, 0.55);
    transform: translateY(-5px);
  }
  .hand:not(.chosen) > .gone {
    filter: brightness(0.6);
  }
  .flown {
    visibility: hidden;
  }
  .place {
    position: relative;
  }
  .place > .tag {
    position: absolute;
    z-index: 1;
    left: 50%;
    bottom: -7px;
    transform: translateX(-50%);
    transition: translate 0.2s ease-out;
    pointer-events: none;
  }
  .caption {
    display: block;
    margin-top: calc(4px + 6 * var(--g));
    font-size: calc(13px + 2 * var(--g));
    line-height: 1.2;
    text-align: center;
  }
  .error {
    margin-bottom: 6px;
  }
  .acts > :global(.pause) {
    flex: 1;
    height: calc(49.6px + 12 * var(--g));
  }
  /* The others have no button: under the one to leave */
  .picking > :global(.aside) {
    position: absolute;
    right: 15px;
    top: calc(66px + 12 * var(--g));
    width: 46px;
    height: 34px;
  }
  .empty {
    display: grid;
    place-items: center;
    height: calc(var(--C) * 1.45 + 20px + 12 * var(--g));
  }
  .note {
    max-width: min(var(--W) - 40px, 340px);
    margin: 0;
    font-size: calc(13px + 1.5 * var(--g));
    line-height: 1.25;
    text-align: center;
    text-wrap: balance;
  }
  .acts {
    display: flex;
    gap: 10px;
    box-sizing: border-box;
    width: 100%;
    margin-top: calc(2px + 8 * var(--g));
    padding: 0 13px;
  }
  .acts > :global(.btn) {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    min-height: calc(49.6px + 12 * var(--g));
    padding: 0 8px;
    font-size: calc(23px + 4 * var(--g));
    white-space: nowrap;
  }

  @media (prefers-reduced-motion: reduce) {
    li,
    .place > button > :global(*),
    .place > .tag {
      transition: none;
    }
  }

  /* A computer: the panel on the right has the room */
  @media (min-width: 900px) and (orientation: landscape) {
    .picking.picking {
      --C: min(112px, (var(--W) - 60px) / 3.4, 100vh * 0.17);
      justify-content: center;
      gap: 6px;
    }
    .hand {
      margin: 22px 0 14px;
    }
    .note {
      max-width: 300px;
      font-size: 14.5px;
    }
    .acts {
      margin-top: 16px;
    }
  }
</style>
