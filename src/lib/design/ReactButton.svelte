<script lang="ts">
  /**
   * The button to react, the panel it opens, and above it the reaction that this player just sent. The
   * place that holds it says where they go (see Table.svelte).
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Icon from "$lib/design/Icon.svelte"
  import Reaction from "$lib/design/Reaction.svelte"
  import { REACTION_ART } from "$lib/design/reaction_art"
  import {
    allowedReactions,
    type AllowedReactions,
    type ReactionName,
    type ShownReaction,
  } from "$lib/reactions"

  export let allowed: AllowedReactions
  /** Their last one, for as long as it shows: the next one has to wait. */
  export let own: ShownReaction | undefined = undefined
  export let colour: string = ""
  /** Without a connection, it wouldn't reach anybody. */
  export let isOnline: boolean = true

  const dispatch: EventDispatcher<{ react: ReactionName }> = createEventDispatcher<{
    react: ReactionName
  }>()

  let isOpen: boolean = false
  $: if (!isOnline) isOpen = false
  let button: HTMLButtonElement

  function pick(name: ReactionName) {
    close()
    dispatch("react", name)
  }

  function close() {
    isOpen = false
    // The buttons of the panel are gone: a keyboard goes on from here
    button.focus({ preventScroll: true })
  }

  function closeWithEscape(event: KeyboardEvent) {
    if (isOpen && event.key === "Escape") close()
  }
</script>

<svelte:window on:keydown={closeWithEscape} />

{#if isOpen}
  <div class="veil" on:click={close} role="presentation" />
{/if}
<button
  bind:this={button}
  aria-disabled={own !== undefined}
  aria-expanded={isOpen}
  aria-label="React"
  class="stamp react {colour}"
  class:open={isOpen}
  disabled={!isOnline}
  on:click={() => (isOpen = !isOpen && own === undefined)}
  title="React"
  type="button"
>
  <Icon name="react" size={29} />
  {#if own !== undefined}
    {#key own.id}
      <i class="wait" style="--since: {Math.min(0, own.since - performance.now())}ms" />
    {/key}
  {/if}
</button>
{#if own !== undefined}
  {#key own.id}
    <div class="mine"><Reaction place="own" reaction={own} who="You" /></div>
  {/key}
{/if}
{#if isOpen}
  <section aria-label="Reactions" class="panel picks" class:two={allowed === "executed"}>
    <div>
      {#each allowedReactions(allowed) as { name, words } (name)}
        <button on:click={() => pick(name)} type="button">
          <img alt="" src={REACTION_ART[name]} />{words}
        </button>
      {/each}
    </div>
  </section>
{/if}

<style>
  .veil {
    position: fixed;
    z-index: 1;
    inset: 0;
    background: rgba(0, 0, 0, 0.34);
  }
  .react {
    position: absolute;
    z-index: 3;
    bottom: var(--react-bottom, 0);
    right: var(--react-right, 0);
    width: 46px;
    height: 46px;
  }
  .react.open {
    --ink: var(--amber);
  }
  /* A dark hand sweeps the button until the next one can go */
  .wait {
    position: absolute;
    inset: 6px;
    background: conic-gradient(transparent var(--swept), rgba(4, 20, 28, 0.8) 0);
    animation: wait 2.3s var(--since) linear both;
  }
  @property --swept {
    syntax: "<angle>";
    inherits: false;
    initial-value: 360deg;
  }
  @keyframes wait {
    from {
      --swept: 0deg;
    }
    to {
      --swept: 360deg;
    }
  }

  .mine {
    --drawing: 96px;
    --words: 14px;
    --name: 14px;
    position: absolute;
    z-index: 4;
    right: var(--mine-right, 0);
    bottom: var(--mine-bottom, 0);
    width: 0;
  }
  .mine > :global(.reaction) {
    bottom: 0;
  }

  .picks {
    position: absolute;
    z-index: 2;
    right: var(--picks-right, 0);
    bottom: var(--picks-bottom, 0);
    box-sizing: border-box;
    width: var(--picks-width);
    padding: 17px 13px 14px;
    transform-origin: 92% 100%;
    animation: picks 0.28s cubic-bezier(0.16, 0.84, 0.3, 1);
  }
  .picks > div {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px 2px;
  }
  .picks.two {
    width: min(var(--picks-width), 269px);
  }
  .picks.two > div {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .picks button {
    display: grid;
    align-content: start;
    justify-items: center;
    gap: 3px;
    padding: 3px 0 4px;
    border: 0;
    border-radius: 6px;
    background: none;
    color: inherit;
    font: inherit;
    font-size: 14px;
    line-height: 1.1;
    text-align: center;
    text-wrap: balance;
    text-shadow: 0 1.5px 1px rgba(0, 0, 0, 0.6);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .picks button:focus-visible {
    outline: 3px solid var(--focus);
  }
  .picks img {
    width: min(78px, 100%);
    height: auto;
    transition: transform 0.15s;
  }
  @media (hover: hover) {
    .picks button:hover img {
      transform: scale(1.09) rotate(-3deg);
    }
  }
  .picks button:active img {
    transform: scale(0.94);
  }
  @keyframes picks {
    from {
      transform: translateY(14px) scale(0.9);
      opacity: 0;
    }
  }
  @media (min-width: 900px) and (orientation: landscape) {
    .mine {
      --drawing: 108px;
    }
    .picks {
      transform-origin: 64% 100%;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .picks {
      animation: none;
    }
    .picks img {
      transition: none;
    }
  }
</style>
