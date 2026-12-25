<script lang="ts">
  /** A game in the Public games. Those of your Game history are tickets: see GameTicket.svelte. */
  import GameCode from "$lib/design/GameCode.svelte"

  export let code: string
  export let isCodeHidden: boolean = false
  /** "5 players", "3m ago". */
  export let facts: readonly string[] = []
  /** What its button says. */
  export let action: "Join" | "Watch"
  export let disabled: boolean = false
</script>

<li class="panel slim game">
  <span class="about">
    <GameCode {code} isHidden={isCodeHidden} />
    <span class="facts">
      {#each facts as fact}<span>{fact}</span>{/each}
    </span>
  </span>
  <span class="actions">
    <button class="btn small" {disabled} on:click type="button">
      <span class="e">{action}</span>
    </button>
  </span>
</li>
