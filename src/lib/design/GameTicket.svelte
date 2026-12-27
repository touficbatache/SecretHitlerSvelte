<script context="module" lang="ts">
  // eslint-disable-next-line @typescript-eslint/typedef -- its keys are the type GameResult
  const COLOURS = {
    "liberal win": "blue",
    "fascist win": "red",
    ongoing: "green",
    "not started": "cream",
  } as const satisfies Record<string, string>

  export type GameResult = keyof typeof COLOURS
</script>

<script lang="ts">
  /** A game of your Game history: a ticket in the colour of who won, with their emblem. */
  import fascist from "$lib/design/art/emblem-fascist.svg"
  import liberal from "$lib/design/art/emblem-liberal.svg"
  import Icon from "$lib/design/Icon.svelte"

  export let code: string
  export let isCodeHidden: boolean = false
  export let result: GameResult
  /** What an ongoing game is at: "presidential power". */
  export let phase: string | undefined = undefined
  /** "5 players", "Dec 2026". */
  export let facts: readonly string[] = []
  /** Everybody can see it. */
  export let isPublic: boolean = false
  /** An old game can't be opened: it has no button. */
  export let canOpen: boolean = false
  export let disabled: boolean = false

  $: digits = isCodeHidden ? "•".repeat(code.length) : code
  $: isOver = result === "liberal win" || result === "fascist win"
</script>

<li class="panel ticket {COLOURS[result]}">
  <span class="emblem">
    {#if isOver}
      <img alt="" src={result === "liberal win" ? liberal : fascist} />
    {:else}
      <Icon name="hourglass" size={44} />
    {/if}
  </span>
  <span class="inside">
    <span class="about">
      <span class="code">
        <!-- In one piece for those who read or copy it, in two halves for the eye -->
        <span aria-label={isCodeHidden ? "Hidden code" : code} class="number ts" role="img">
          <span>{digits.slice(0, 3)}</span><span>{digits.slice(3)}</span>
        </span>
        <slot />
      </span>
      <span class="result ts">
        <span class="outcome">{result}{phase === undefined ? "" : `: ${phase}`}</span>
        {#if isPublic}
          <span class="public" title="Public game"><Icon name="public" size={17} /></span>
        {/if}
      </span>
      <span class="facts">{facts.join(" · ")}</span>
    </span>
    {#if canOpen}
      <button
        class="btn small {result === 'ongoing' ? 'mint' : 'dark'}"
        {disabled}
        on:click
        type="button"
      >
        <span class="e">{result === "ongoing" ? "Rejoin" : "View"}</span>
      </button>
    {/if}
  </span>
</li>
