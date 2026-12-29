<script context="module" lang="ts">
  import type { GameResult } from "$lib/design/GameTicket.svelte"

  export interface HistoryGame {
    code: string
    /** With the code, which game it is: another one may have the same code. */
    createdAt: number
    /** "5 players", "Dec 2026". */
    facts: string[]
    result: GameResult
    /** What an ongoing game is at. */
    phase?: string
    isPublic: boolean
    /** Its code may now be another group's game: it opens from the archive, and isn't copied. */
    isArchived: boolean
  }

  export interface HistoryList {
    games: HistoryGame[]
    /** Why they couldn't be loaded. */
    failure?: string
  }
</script>

<script lang="ts">
  /** The player's games. What its buttons do is in routes/history. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Card from "$lib/design/Card.svelte"
  import GameTicket from "$lib/design/GameTicket.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import Over from "$lib/design/screens/Over.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"

  export let list: Promise<HistoryList>
  /** Streamer mode: the codes only show while a button is held down. */
  export let hasHiddenCodes: boolean = false
  export let isRevealed: boolean = false
  /** Starts showing the codes (see hold.ts). */
  export let press: (event: Event) => void
  /** Hides them again. A mouse or a finger does it by itself, the keyboard doesn't. */
  export let release: () => void
  export let copiedCode: string | undefined = undefined
  export let isJoining: boolean = false
  /** Why a game couldn't be opened. */
  export let error: string = ""
  export let isErrorOpen: boolean = false

  const dispatch: EventDispatcher<{
    back: null
    copy: string
    open: HistoryGame
    retry: null
    create: null
    join: null
  }> = createEventDispatcher<{
    back: null
    copy: string
    open: HistoryGame
    retry: null
    create: null
    join: null
  }>()
</script>

<Screen>
  <div class="history">
    <header>
      <button aria-label="Back" class="stamp" on:click={() => dispatch("back")} type="button">
        <Icon name="back" size={24} />
      </button>
      <h1 class="e ts">Game history</h1>
    </header>
    {#await list}
      <div class="none" data-loading><Icon name="spinner" size={48} /></div>
    {:then { games, failure }}
      {#if failure !== undefined}
        <div class="none">
          <p class="ts">{failure}</p>
          <button class="btn small" on:click={() => dispatch("retry")} type="button">
            <span class="e">Try again</span>
          </button>
        </div>
      {:else if games.length === 0}
        <div class="none">
          <Card kind="policy-back" width="82px" />
          <div>
            <h2 class="e ts">No games yet</h2>
            <p class="ts">Your games will show up here.</p>
          </div>
          <div class="start">
            <button class="btn big" on:click={() => dispatch("create")} type="button">
              <span class="lines e">Create game</span>
            </button>
            <button class="btn dark big" on:click={() => dispatch("join")} type="button">
              <span class="lines e">Join game</span>
            </button>
          </div>
        </div>
      {:else}
        <ul>
          <!-- No key: an old game's code can be used again by a newer one -->
          {#each games as game}
            {@const { code, facts, result, phase, isPublic, isArchived } = game}
            <GameTicket
              {code}
              disabled={isJoining}
              {facts}
              isCodeHidden={hasHiddenCodes && !isRevealed}
              {isPublic}
              on:click={() => dispatch("open", game)}
              {phase}
              {result}
            >
              {#if hasHiddenCodes}
                <button
                  aria-label="Hold to show the codes"
                  class="tap"
                  class:held={isRevealed}
                  on:blur={release}
                  on:keydown={(event) => [" ", "Enter"].includes(event.key) && press(event)}
                  on:keyup={release}
                  on:mousedown={press}
                  on:touchstart={press}
                  type="button"
                >
                  <Icon name="hidden" size={21} />
                </button>
              {/if}
              {#if !isArchived}
                <button
                  aria-label="Copy the code"
                  class="tap"
                  class:done={copiedCode === code}
                  on:click={() => dispatch("copy", code)}
                  type="button"
                >
                  <Icon name={copiedCode === code ? "check" : "copy"} size={20} />
                </button>
              {/if}
            </GameTicket>
          {/each}
        </ul>
      {/if}
    {/await}
  </div>

  {#if isErrorOpen}
    <Over label="An error occurred" on:close={() => (isErrorOpen = false)} width={400}>
      <div class="panel oops">
        <p role="alert">An error occurred: {error}</p>
        <button class="btn small" on:click={() => (isErrorOpen = false)} type="button">
          <span class="e">Close</span>
        </button>
      </div>
    </Over>
  {/if}
</Screen>

<style>
  /* the title stays, and the games slide under it */
  .history {
    display: flex;
    flex-direction: column;
    height: 100dvh;
  }
  header {
    display: flex;
    flex: none;
    align-items: center;
    padding: calc(14px + env(safe-area-inset-top)) 16px 8px;
  }
  /* as wide as the button on the other side, so that the title is in the middle */
  header::after {
    content: "";
    flex: none;
    width: 48px;
  }
  h1 {
    flex: 1;
    margin: 0;
    color: var(--amber);
    font-size: min(33px, 9vw);
    text-align: center;
    white-space: nowrap;
  }
  ul {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr);
    /* a ticket with more lines is higher, even if the list has to scroll */
    grid-auto-rows: max-content;
    align-content: start;
    gap: 14px;
    min-height: 0;
    margin: 0;
    padding: 12px max(12px, 50% - 220px) calc(44px + env(safe-area-inset-bottom));
    overflow: hidden auto;
    list-style: none;
    mask-image: linear-gradient(transparent, #000 12px calc(100% - 46px), rgba(0, 0, 0, 0.12));
  }
  .none {
    display: grid;
    flex: 1;
    align-content: center;
    justify-items: center;
    gap: 16px;
    box-sizing: border-box;
    width: min(100%, 390px);
    margin: 0 auto;
    padding: 0 24px calc(60px + env(safe-area-inset-bottom));
    text-align: center;
    text-wrap: balance;
  }
  .none p {
    margin: 0;
  }
  .none h2 {
    margin: 0 0 8px;
    color: var(--amber);
    font-size: 29px;
    font-weight: inherit;
    line-height: 1.1;
  }
  .none h2 + p {
    font-size: 16.5px;
  }
  .start {
    display: grid;
    gap: 18px;
    width: 100%;
    margin-top: 12px;
  }
  .oops {
    display: grid;
    justify-items: center;
    gap: 16px;
    text-align: center;
  }
  .oops p {
    margin: 0;
  }

  @media (min-width: 900px) {
    header {
      padding: 32px max(32px, 50% - 540px) 20px;
    }
    h1 {
      font-size: 46px;
    }
  }
  /* with the larger tickets of panels.css: two of them don't fit side by side before */
  @media (min-width: 1000px) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px 24px;
      padding: 12px max(32px, 50% - 540px) 56px;
    }
  }
</style>
