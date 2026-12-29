<script lang="ts">
  /**
   * A player's reaction: a drawing that makes one small gesture, and its words. It grows out of a
   * coin or of a button, and goes back into it after 2.3 seconds (REACTION_MS).
   *
   * Its place gives the sizes: --drawing is the width of the drawing, --words the letters.
   */
  import { REACTION_ART } from "$lib/design/reaction_art"
  import { shrinkName } from "$lib/design/shrink_name"
  import { REACTIONS, type ShownReaction } from "$lib/reactions"

  export let reaction: ShownReaction
  /**
   * "seat": over the player's coin, above their name. "row": the same, with the name above it, for
   * the players at the top of a phone. "boards": between the two boards. "own": above the button.
   */
  export let place: "seat" | "row" | "boards" | "own"
  /** The player's name, for the places that don't have it already. */
  export let who: string | undefined = undefined

  $: words = REACTIONS.find(({ name }) => name === reaction.name)?.words ?? ""

  // It may already have been on the screen for a while, in another place
  const delay: number = Math.min(0, reaction.since - performance.now())
</script>

<div class="reaction at-{place}" style="--since: {delay}ms">
  <img alt="" class={reaction.name} src={REACTION_ART[reaction.name]} />
  {#if who !== undefined}<b class="name" use:shrinkName={who}>{who}</b>{/if}
  <b class="words">{words}</b>
</div>

<style>
  .reaction {
    --paper: #fff3d6;
    --ink: #231d14;
    position: absolute;
    z-index: 20;
    width: max-content;
    pointer-events: none;
    translate: -50% 0;
    filter: drop-shadow(0 4px 4px rgba(0, 0, 0, 0.45));
    animation: reaction-grow 2.3s var(--since) both;
  }
  img {
    display: block;
    width: var(--drawing);
    max-width: none;
    height: auto;
    animation: 1.8s calc(0.22s + var(--since)) cubic-bezier(0.45, 0, 0.4, 1) both;
  }
  .words {
    position: relative;
    box-sizing: border-box;
    width: max-content;
    padding: 1px 6px 3px;
    border-radius: 5px;
    background: var(--paper);
    box-shadow: 0 0 0 1.5px var(--ink), 0 0 0 3px var(--paper), 0 2px 0 3px #a08a5c;
    color: var(--ink);
    font: var(--words) / 1 var(--title-font);
    text-align: center;
    text-wrap: balance;
    rotate: -3deg;
  }
  .name {
    box-sizing: border-box;
    overflow: hidden;
    color: var(--amber);
    font: var(--weight) var(--name, 12.5px) / 14px var(--text-font);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* the drawing, the words, then the player's own name, which stays */
  .at-seat {
    display: flex;
    flex-direction: column;
    align-items: center;
    transform-origin: 50% 60%;
  }
  .at-seat > .words {
    margin-top: -4px;
    white-space: nowrap;
  }

  /* the name, the words, then the drawing: there is no room above for the drawing to come first */
  .at-row {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: var(--height);
    transform-origin: 50% 34px;
  }
  .at-row > .name {
    max-width: min(74px, 18.5vw);
    text-shadow: 0 1.5px 1px rgba(0, 0, 0, 0.6);
  }
  .at-row > .words {
    z-index: 1;
    max-width: min(78px, 19.5vw);
    margin-top: 4px;
    line-height: 0.98;
    rotate: -1.5deg;
  }
  .at-row > img {
    position: absolute;
    bottom: 0;
    order: 3;
  }
  /* its words take two lines */
  .at-row > .no-choice {
    width: calc(var(--drawing) * 0.8);
  }

  /* the drawing on the left, the name and the words on the right */
  .at-boards {
    display: grid;
    grid-template-columns: auto auto;
    align-content: center;
    justify-content: center;
    justify-items: center;
  }
  .at-boards > img {
    grid-row: 1 / 3;
    margin-right: -3px;
  }
  .at-boards > .name {
    align-self: end;
    max-width: 76px;
  }
  .at-boards > .words {
    align-self: start;
    max-width: calc(var(--words) * 5.15);
    margin-top: 2px;
    line-height: 0.98;
  }

  .at-own {
    display: flex;
    flex-direction: column;
    align-items: center;
    transform-origin: 60% 130%;
  }
  .at-own > .name {
    margin-top: -6px;
  }
  .at-own > .words {
    margin-top: 2px;
  }
  /* a dark tab on top of the words */
  .at-boards > .name,
  .at-own > .name {
    padding: 1px 6px 2px;
    border-radius: 5px 5px 0 0;
    background: var(--ink);
    box-shadow: 0 0 0 2px var(--paper);
    rotate: -3deg;
  }

  @keyframes reaction-grow {
    0% {
      transform: scale(0.35);
      opacity: 0;
      animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1.2);
    }
    13%,
    90% {
      transform: none;
      opacity: 1;
      animation-timing-function: cubic-bezier(0.5, 0, 0.8, 0.4);
    }
    100% {
      transform: scale(0.35);
      opacity: 0;
    }
  }

  /* One gesture each, all as long and as soft as the others */
  .trust-me {
    transform-origin: 50% 95%;
    animation-name: sway;
  }
  .liar {
    transform-origin: 78% 55%;
    animation-name: grow;
  }
  .not-me {
    transform-origin: 50% 92%;
    animation-name: slam;
  }
  .no-choice {
    transform-origin: 50% 100%;
    animation-name: sway;
  }
  .hmm {
    transform-origin: 50% 100%;
    animation-name: peek;
  }
  .bravo {
    transform-origin: 40% 90%;
    animation-name: clap;
  }
  .what {
    transform-origin: 50% 90%;
    animation-name: jump;
  }
  .hurry-up {
    transform-origin: 45% 100%;
    animation-name: nod;
  }
  @keyframes sway {
    0%,
    70%,
    100% {
      transform: none;
    }
    20% {
      transform: rotate(-3deg);
    }
    50% {
      transform: rotate(3deg);
    }
  }
  @keyframes grow {
    0% {
      transform: scaleX(0.8);
    }
    55%,
    100% {
      transform: none;
    }
  }
  @keyframes slam {
    0%,
    65%,
    100% {
      transform: none;
    }
    25% {
      transform: translateY(-6%) rotate(-3deg);
    }
    42% {
      transform: scale(1.04, 0.95);
    }
  }
  @keyframes peek {
    0%,
    70%,
    100% {
      transform: none;
    }
    25%,
    45% {
      transform: translateX(-4%) rotate(-2.5deg);
    }
  }
  @keyframes clap {
    0%,
    35%,
    70%,
    100% {
      transform: none;
    }
    17%,
    52% {
      transform: rotate(-4deg) scale(0.96);
    }
  }
  @keyframes jump {
    0%,
    65%,
    100% {
      transform: none;
    }
    25% {
      transform: translateY(-6%);
    }
    45% {
      transform: scale(1.03, 0.97);
    }
  }
  @keyframes nod {
    0%,
    70%,
    100% {
      transform: none;
    }
    40% {
      transform: scaleY(0.95) rotate(-2.5deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .reaction {
      animation-name: reaction-fade;
    }
    .reaction > img {
      animation: none;
    }
    @keyframes reaction-fade {
      0%,
      100% {
        opacity: 0;
      }
      9%,
      91% {
        opacity: 1;
      }
    }
  }
</style>
