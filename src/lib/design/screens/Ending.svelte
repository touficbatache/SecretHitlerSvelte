<script lang="ts">
  /**
   * The end of a game: who won, why, and who everybody was. What its buttons do is in
   * components/GameEnding.svelte.
   */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Overlay from "$lib/components/Overlay.svelte"
  import { type Character, CHARACTERS } from "$lib/design/characters"
  import { teamName } from "$lib/design/move_words"
  import { fitWidth } from "$lib/fit_width"
  import type { Player, PlayerMembership } from "$lib/player"

  export let team: PlayerMembership
  /** Why they won. */
  export let reason: string
  export let winners: readonly Player[]
  export let losers: readonly Player[]
  /** Another player has already opened the next game. */
  export let hasNextGame: boolean = false
  export let isJoining: boolean = false
  /** Why the next game couldn't be joined, if it couldn't. */
  export let failure: string | undefined = undefined
  export let watching: boolean = false

  const dispatch: EventDispatcher<{ playAgain: null; board: null; leave: null }> =
    createEventDispatcher<{ playAgain: null; board: null; leave: null }>()

  /** At the end of a game the roles are no longer secret, so everybody has a portrait. */
  function portrait({ assetReference }: Player): string | undefined {
    return assetReference === undefined
      ? undefined
      : CHARACTERS[assetReference as Character]?.portrait
  }

  $: isLiberal = team === "liberal"
  $: isLong = hasNextGame && !isJoining && !watching
</script>

<Overlay classes="new-look absolute inset-0" windowClasses="absolute inset-0">
  <div class="rays end" class:blue={isLiberal} class:long={isLong} class:red={!isLiberal}>
    <div class="poster">
      <div class="hero">
        <i class="side" class:column={isLiberal} class:sword={!isLiberal} />
        {#if isLiberal}
          <div aria-label="Golden dove" class="win-dove" role="img" />
        {:else}
          <div aria-label="Reptile in uniform" class="win-reptile" role="img" />
        {/if}
        <i class="side" class:column={isLiberal} class:sword={!isLiberal} />
      </div>
      <h1 class="banner" class:blue={isLiberal} class:red={!isLiberal}>
        <span>{teamName(team)} win</span>
      </h1>
      <p class="why ts">{reason}</p>
    </div>

    <div class="cast">
      <ul aria-label="Winners" class="won" data-n={winners.length}>
        {#each winners as player (player.id)}
          <li>
            <span class="coin {isLiberal ? 'blue' : 'red'}">
              <img alt="" src={portrait(player)} />
            </span>
            <span class="name ts" class:me={player.self} dir="auto" use:fitWidth={player.name}
              >{player.name}</span
            >
          </li>
        {/each}
      </ul>
      <section
        aria-label="Defeated"
        class="panel deep lost"
        class:blue={!isLiberal}
        class:red={isLiberal}
      >
        <h2 class="e ts">Defeated</h2>
        <ul data-n={losers.length}>
          {#each losers as player (player.id)}
            <li>
              <span class="coin {isLiberal ? 'red' : 'blue'}">
                <img alt="" src={portrait(player)} />
              </span>
              <span class="name ts" class:me={player.self} dir="auto" use:fitWidth={player.name}
                >{player.name}</span
              >
            </li>
          {/each}
        </ul>
      </section>
      {#if failure !== undefined}
        <p class="failure ts" role="alert">Couldn't join the next game: {failure}</p>
      {/if}
      <!-- All of them wait for the answer: a player who left meanwhile would be brought into the
           next game anyway -->
      <div class="acts">
        <button
          class="see ts"
          disabled={isJoining}
          on:click={() => dispatch("board")}
          type="button"
        >
          <span>See the board</span>
        </button>
        <button
          class="btn dark"
          disabled={isJoining}
          on:click={() => dispatch("leave")}
          type="button"
        >
          <span class="e">Leave</span>
        </button>
        {#if !watching}
          <button
            class="btn again"
            class:busy={isJoining}
            disabled={isJoining}
            on:click={() => dispatch("playAgain")}
            type="button"
          >
            <span class="e">
              {isJoining ? "Joining..." : hasNextGame ? "Join the next game" : "Play again"}
            </span>
          </button>
        {/if}
      </div>
    </div>
  </div>
</Overlay>

<style>
  /* --q is one pixel of the 390 x 844 mockup: every size follows the screen */
  .end.end {
    background-color: var(--page);
    --st: env(safe-area-inset-top, 0px);
    --sb: env(safe-area-inset-bottom, 0px);
    --q: clamp(0.6px, min(100vw / 390, (100dvh - var(--st)) / 844), 1.7px);
    --z: 1px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: calc(37 * var(--q) + var(--st)) max(26px, 28 * var(--q))
      calc(34 * var(--q) + max(0px, var(--sb) - 10px));
  }
  ul,
  p,
  h1 {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  /* On a phone the two halves are one column, on a computer they stand side by side */
  .poster,
  .cast {
    display: contents;
  }

  /* The picture takes the room that is left */
  .hero {
    position: relative;
    flex: 1 1 auto;
    min-height: calc(76 * var(--q));
    max-height: calc(230 * var(--q));
    margin: 0 calc(50% - 50vw);
  }
  .hero > .win-dove,
  .hero > .win-reptile {
    position: absolute;
    top: 0;
    left: 50%;
    width: auto;
    height: 100%;
    transform: translateX(-50%);
  }
  /* They stand next to the picture, as high as it is, and stop above the banner */
  .side {
    --in: 35;
    position: absolute;
    top: 3%;
    bottom: 4.8%;
    left: calc(var(--in) * var(--q));
    filter: drop-shadow(0 1.5px 1.3px rgba(0, 0, 0, 0.4)) drop-shadow(0 4px 4px rgba(0, 0, 0, 0.35));
  }
  .side.sword {
    --in: 50;
    top: -1.3%;
    bottom: 0.4%;
  }
  .side.side {
    --q: inherit;
  }
  .side.column {
    width: calc(31 * var(--q));
  }
  .side.sword {
    width: calc(34 * var(--q));
  }
  .side:last-child {
    left: auto;
    right: calc(var(--in) * var(--q));
    transform: scaleX(-1);
  }

  .poster > .banner {
    position: relative;
    flex: none;
    flex-direction: column;
    margin: calc(27 * var(--q)) max(-6px, -6 * var(--q)) 0;
    min-height: calc(78 * var(--q));
    padding: calc(6 * var(--q)) 14px calc(11 * var(--q));
    font-size: calc(47 * var(--q));
    line-height: 1;
  }
  .why {
    flex: none;
    padding-top: calc(14 * var(--q));
    font-size: max(15px, 18 * var(--q));
  }

  /* Up to four in a row, five and six in rows of three */
  ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: calc(9 * var(--q)) 0;
  }
  li {
    --of: 4;
    display: flex;
    flex-direction: column;
    align-items: center;
    flex: none;
    width: calc(100% / var(--of));
    min-width: 0;
  }
  ul[data-n="1"] li,
  ul[data-n="2"] li {
    --of: 2.8;
  }
  ul[data-n="3"] li,
  ul[data-n="5"] li,
  ul[data-n="6"] li {
    --of: 3;
  }
  li > .coin {
    --s: calc(var(--c) * var(--q));
  }
  li > .name {
    max-width: calc(100% - 4px);
    margin-top: calc(10 * var(--q));
    font-size: max(12.5px, 14 * var(--q));
    line-height: 1.3;
  }
  .won {
    --c: 64;
    flex: none;
    padding: calc(12.5 * var(--q)) 0 calc(15 * var(--q));
  }
  .won[data-n="1"],
  .won[data-n="2"] {
    --c: 88;
  }
  .won[data-n="3"] {
    --c: 76;
  }
  .won[data-n="5"],
  .won[data-n="6"] {
    --c: 58;
  }
  .lost {
    --c: 48;
    flex: none;
    margin-top: auto;
    padding: calc(15 * var(--q)) 12px calc(19.5 * var(--q));
    text-align: center;
  }
  .lost > h2 {
    margin: 0;
    padding: 0 0 calc(5 * var(--q));
    font-size: max(18px, 21 * var(--q));
  }
  .lost li {
    width: 25%;
  }
  .lost li > .name {
    margin-top: calc(8 * var(--q));
    font-size: max(12px, 13 * var(--q));
  }
  .lost ul[data-n="5"],
  .lost ul[data-n="6"] {
    --c: 42;
  }
  .lost ul[data-n="5"] li,
  .lost ul[data-n="6"] li {
    width: 33.33%;
  }
  .failure {
    flex: none;
    padding-top: calc(14 * var(--q));
    font-size: 14px;
    text-align: center;
    text-wrap: balance;
  }

  .acts {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    gap: 0 calc(12 * var(--q));
    align-items: flex-start;
    padding-top: calc(1 * var(--q));
  }
  .acts > .btn {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    min-height: max(50px, 63 * var(--q));
    padding: 6px 12px;
    font-size: max(21px, 26 * var(--q));
    white-space: nowrap;
  }
  .acts > .dark {
    flex: 0 0 33.5%;
    min-height: max(46px, 58 * var(--q));
    font-size: max(19px, 23 * var(--q));
  }
  /* A link, as high as a finger needs */
  .see {
    flex: 1 0 100%;
    min-height: 44px;
    margin: 0 0 calc(2 * var(--q));
    padding: 0;
    border: 0;
    background: none;
    color: var(--amber);
    font: inherit;
    font-size: max(15px, 16 * var(--q));
    cursor: pointer;
  }
  .see > span {
    padding-bottom: 2px;
    border-bottom: 2px solid currentColor;
  }
  .see:disabled {
    opacity: 0.6;
    cursor: default;
  }
  .see:focus-visible {
    outline: 3px solid var(--focus);
  }
  /* A spectator only has "Leave" */
  .acts > .dark:last-child {
    flex: 1 1 0;
  }
  /* "Join the next game" shares its row too */
  .long .acts > .again {
    padding-inline: 6px;
    font-size: min(max(18px, 23 * var(--q)), 5.6vw);
  }

  /* A tablet held upright: the column of a phone, in the middle */
  @media (min-width: 600px) and (max-aspect-ratio: 11/10) {
    .end.end {
      padding-inline: max(28px, 50% - 185 * var(--q));
    }
    .side {
      left: calc(50% - (195 - var(--in)) * var(--q));
    }
    .side:last-child {
      left: auto;
      right: calc(50% - (195 - var(--in)) * var(--q));
    }
  }

  /* A computer: the poster on the left, the players on the right. In units of 960 x 600 */
  @media (min-aspect-ratio: 11/10) {
    .end.end {
      --q: clamp(0.72px, min(100vw / 960, 100dvh / 600), 2.4px);
      --z: max(1px, var(--q));
      --x: 0.275;
      --y: 0.43;
      --spread: calc(780 * var(--q));
      display: grid;
      grid-template-columns: minmax(0, 46fr) minmax(0, 41fr);
      column-gap: calc(38 * var(--q));
      align-items: center;
      padding: calc(36 * var(--q)) max(calc(44 * var(--q)), 50% - 460 * var(--q));
    }
    .poster,
    .cast {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .poster {
      align-self: stretch;
      justify-content: center;
    }
    .hero {
      min-height: calc(130 * var(--q));
      max-height: calc(330 * var(--q));
      margin: 0;
    }
    .side {
      --in: 0;
    }
    .side.sword {
      --in: 22;
    }
    .side.column {
      width: calc(42 * var(--q));
    }
    .side.sword {
      width: calc(48 * var(--q));
    }
    .poster > .banner {
      margin: calc(30 * var(--q)) 0 0;
      min-height: calc(92 * var(--q));
      font-size: calc(60 * var(--q));
    }
    .why {
      padding-top: calc(18 * var(--q));
      font-size: max(15px, 20 * var(--q));
    }
    .won {
      --c: 84;
      padding: 0;
      gap: calc(14 * var(--q)) 0;
    }
    .won[data-n="1"],
    .won[data-n="2"] {
      --c: 116;
    }
    .won[data-n="3"] {
      --c: 100;
    }
    .won[data-n="5"],
    .won[data-n="6"] {
      --c: 74;
    }
    .lost {
      --c: 56;
      margin-top: calc(30 * var(--q));
    }
    .lost ul[data-n="5"],
    .lost ul[data-n="6"] {
      --c: 50;
    }
    .acts {
      padding-top: calc(14 * var(--q));
    }
    .acts > .btn.btn {
      min-height: max(46px, 52 * var(--q));
      padding: 6px;
      font-size: max(17px, 19 * var(--q));
    }
  }
</style>
