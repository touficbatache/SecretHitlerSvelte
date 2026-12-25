<script context="module" lang="ts">
  import type { GameResult } from "$lib/design/GameRow.svelte"

  export interface HistoryGame {
    code: string
    /** "5 players", "Dec 2026". */
    facts: string[]
    result: GameResult
    /** What an ongoing game is at. */
    phase?: string
    isPublic: boolean
    /** Its code may now be another group's game: it can't be joined or copied. */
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
  import { fade } from "svelte/transition"

  import { clickOutside } from "$lib/click_outside"
  import GameRow from "$lib/design/GameRow.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"
  import Window from "$lib/design/Window.svelte"

  export let list: Promise<HistoryList>
  /** Streamer mode: the codes only show while a button is held down. */
  export let hasHiddenCodes: boolean = false
  export let isRevealed: boolean = false
  /** Starts showing the codes (see hold.ts). */
  export let press: (event: Event) => void
  export let copiedCode: string | undefined = undefined
  export let isJoining: boolean = false
  /** Why a game couldn't be rejoined. */
  export let error: string = ""
  export let isErrorOpen: boolean = false

  const dispatch: EventDispatcher<{ back: null; copy: string; rejoin: string; retry: null }> =
    createEventDispatcher<{ back: null; copy: string; rejoin: string; retry: null }>()
</script>

<Screen>
  <div class="history">
    <Window isPage on:back={() => dispatch("back")} title="Game history">
      {#await list}
        <div class="no-games tall"><Icon name="spinner" size={48} /></div>
      {:then { games, failure }}
        {#if failure !== undefined}
          <div class="no-games tall">
            <p>{failure}</p>
            <button class="btn small" on:click={() => dispatch("retry")} type="button">
              <span class="e">Try again</span>
            </button>
          </div>
        {:else if games.length === 0}
          <div class="no-games tall"><p>You haven't played any games yet.</p></div>
        {:else}
          <ul class="games">
            <!-- No key: an old game's code can be used again by a newer one -->
            {#each games as { code, facts, result, phase, isPublic, isArchived }}
              <GameRow
                action={isArchived ? undefined : "Rejoin"}
                {code}
                disabled={isJoining}
                {facts}
                isCodeHidden={hasHiddenCodes && !isRevealed}
                {isPublic}
                on:click={() => dispatch("rejoin", code)}
                {phase}
                {result}
              >
                {#if hasHiddenCodes}
                  <button
                    class="stamp small"
                    class:held={isRevealed}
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
                    class="stamp small"
                    on:click={() => dispatch("copy", code)}
                    type="button"
                  >
                    <Icon name={copiedCode === code ? "check" : "copy"} size={20} />
                  </button>
                {/if}
              </GameRow>
            {/each}
          </ul>
        {/if}
      {/await}
    </Window>
  </div>

  {#if isErrorOpen}
    <div class="over" transition:fade={{ duration: 150 }}>
      <div class="veil" />
      <div class="panel oops" use:clickOutside={{ callback: () => (isErrorOpen = false) }}>
        <p role="alert">An error occurred: {error}</p>
        <button class="btn small" on:click={() => (isErrorOpen = false)} type="button">
          <span class="e">Close</span>
        </button>
      </div>
    </div>
  {/if}
</Screen>

<style>
  .history {
    width: min(100%, 680px);
    box-sizing: border-box;
    margin: 0 auto;
    padding: 28px 18px calc(32px + env(safe-area-inset-bottom));
  }
  .games {
    margin-top: 18px;
  }
  .tall {
    align-content: center;
    min-height: min(300px, 45dvh);
  }
  .tall p {
    margin: 0;
  }
  .over {
    position: fixed;
    z-index: 5;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 24px;
  }
  .oops {
    z-index: 2;
    display: grid;
    justify-items: center;
    gap: 16px;
    max-width: 400px;
    text-align: center;
  }
  .oops p {
    margin: 0;
  }

  @media (min-width: 900px) {
    .history {
      padding-block: 48px;
    }
  }
</style>
