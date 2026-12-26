<script lang="ts">
  /**
   * The end of a game: who won, why, and who everybody was. What its buttons do is in
   * components/GameEnding.svelte.
   */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Overlay from "$lib/components/Overlay.svelte"
  import { type Character, CHARACTERS } from "$lib/design/characters"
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
        <span>{isLiberal ? "Liberals" : "Fascists"}</span> <small>won the game</small>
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
          class="btn dark see"
          disabled={isJoining}
          on:click={() => dispatch("board")}
          type="button"
        >
          <span class="e">See the board</span>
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
    padding: calc(42 * var(--q) + var(--st)) max(26px, 28 * var(--q))
      calc(48 * var(--q) + max(0px, var(--sb) - 24px));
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
    max-height: calc(232 * var(--q));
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
  .side {
    position: absolute;
    top: calc(16 * var(--q));
    bottom: calc(-34 * var(--q));
    left: max(23px, 27 * var(--q));
  }
  .side.side {
    --q: inherit;
  }
  .side:last-child {
    left: auto;
    right: max(23px, 27 * var(--q));
    transform: scaleX(-1);
  }

  .poster > .banner {
    position: relative;
    flex: none;
    flex-direction: column;
    margin: 0 max(-6px, -6 * var(--q));
    min-height: calc(78 * var(--q));
    padding: calc(6 * var(--q)) 14px calc(11 * var(--q));
    font-size: calc(43 * var(--q));
    line-height: 1;
  }
  .banner > small {
    font-size: max(13px, 16 * var(--q));
    line-height: 1.15;
  }
  .why {
    flex: none;
    padding-top: calc(19 * var(--q));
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
    margin-top: calc(9 * var(--q));
    font-size: max(12.5px, 14 * var(--q));
    line-height: 1.3;
  }
  .won {
    --c: 64;
    flex: none;
    padding: calc(16 * var(--q)) 0 calc(15 * var(--q));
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
    gap: calc(11 * var(--q)) 10px;
    padding-top: calc(17 * var(--q));
  }
  .acts > .btn {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    min-height: max(52px, 62 * var(--q));
    padding: 6px 12px;
    font-size: max(23px, 27 * var(--q));
    white-space: nowrap;
  }
  .acts > .dark {
    flex: 0 0 36%;
    font-size: max(21px, 24 * var(--q));
  }
  .acts > .see {
    flex: 1 0 100%;
    min-height: max(44px, 44 * var(--q));
    font-size: max(19px, 22 * var(--q));
  }
  /* A spectator has two buttons */
  .acts > .dark:last-child {
    flex: 1 1 0;
  }
  /* Short phones: one row */
  @media (max-height: 700px) and (max-aspect-ratio: 11/10) {
    .acts {
      flex-wrap: nowrap;
      gap: 7px;
    }
    .acts > .btn.btn {
      flex: 1 1 auto;
      min-height: 50px;
      padding: 6px 4px;
      font-size: min(20px, 4.7vw);
    }
  }
  /* "Join the next game" is too long to share a row */
  .long .acts {
    flex-wrap: wrap;
  }
  .long .acts > .btn.see {
    flex: 1 1 0;
  }
  .long .acts > .btn.dark:not(.see) {
    flex: 0 0 36%;
  }
  .long .acts > .btn.again {
    flex: 1 0 100%;
  }
  .long .acts > .btn.dark {
    min-height: max(44px, 44 * var(--q));
    font-size: max(19px, 22 * var(--q));
  }

  /* A tablet held upright: the column of a phone, in the middle */
  @media (min-width: 600px) and (max-aspect-ratio: 11/10) {
    .end.end {
      padding-inline: max(28px, 50% - 185 * var(--q));
    }
    .side {
      left: calc(50% - 184 * var(--q));
    }
    .side:last-child {
      right: calc(50% - 184 * var(--q));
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
      max-height: calc(352 * var(--q));
      margin: 0;
    }
    .side {
      left: calc(8 * var(--q));
      scale: 1.2 1;
      transform-origin: center;
    }
    .side:last-child {
      right: calc(8 * var(--q));
    }
    .poster > .banner {
      margin: 0;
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
      flex-wrap: nowrap;
      padding-top: calc(30 * var(--q));
    }
    .acts > .btn.btn,
    .long .acts > .btn.btn {
      flex: 1 1 auto;
      min-height: max(46px, 52 * var(--q));
      padding: 6px;
      font-size: max(17px, 19 * var(--q));
    }
  }
</style>
