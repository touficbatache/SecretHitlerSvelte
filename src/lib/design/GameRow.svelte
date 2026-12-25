<script context="module" lang="ts">
  // eslint-disable-next-line @typescript-eslint/typedef -- its keys are the type GameResult
  const RESULTS = {
    "liberal win": "blue",
    "fascist win": "red",
    ongoing: "green",
    "not started": "dark",
  } as const satisfies Record<string, string>

  export type GameResult = keyof typeof RESULTS
</script>

<script lang="ts">
  /** A game in a list: Public games, or your own Game history. */
  import GameCode from "$lib/design/GameCode.svelte"
  import Icon from "$lib/design/Icon.svelte"

  export let code: string
  export let isCodeHidden: boolean = false
  /** "5 players", "3m ago". */
  export let facts: readonly string[] = []
  /** How a game of your history ended, or where it is. */
  export let result: GameResult | undefined = undefined
  /** What an ongoing game is at: "presidential power". */
  export let phase: string | undefined = undefined
  /** Points out, in your history, a game that everybody can see. */
  export let isPublic: boolean = false
  /** What its button says. Without it, there is no button. */
  export let action: "Join" | "Watch" | "Rejoin" | undefined = undefined
  export let disabled: boolean = false
</script>

<li class="panel slim game">
  <span class="about">
    <GameCode {code} isHidden={isCodeHidden} />
    <span class="facts">
      {#if result !== undefined}
        <b class="tag big {RESULTS[result]}">
          {#if phase === undefined}{result}{:else}{result}:<br />{phase}{/if}
        </b>
      {/if}
      {#if isPublic}<span class="public" title="Public game"><Icon name="public" size={20} /></span
        >{/if}
      {#each facts as fact}<span>{fact}</span>{/each}
    </span>
  </span>
  {#if $$slots.default || action !== undefined}
    <span class="actions">
      <slot />
      {#if action !== undefined}
        <button class="btn small" {disabled} on:click type="button">
          <span class="e">{action}</span>
        </button>
      {/if}
    </span>
  {/if}
</li>

<style>
  .public {
    display: flex;
  }
</style>
