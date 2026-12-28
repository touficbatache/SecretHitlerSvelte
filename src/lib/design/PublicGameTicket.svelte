<script context="module" lang="ts">
  export interface PublicGame {
    code: string
    /** "4 of 10 players", "In progress". */
    state: string
    /** In small under it: "3m ago", "8 players", "26m ago". */
    facts: readonly string[]
  }
</script>

<script lang="ts">
  /** A game of the Public games: a green ticket to join it, or a cream one to watch it. */
  import Icon from "$lib/design/Icon.svelte"

  export let game: PublicGame
  /** What its button says. */
  export let action: "Join" | "Watch"
  export let disabled: boolean = false
</script>

<li class="panel ticket {action === 'Join' ? 'green' : 'cream'}">
  <span class="emblem">
    <Icon name={action === "Join" ? "players" : "watch"} size={action === "Join" ? 54 : 42} />
  </span>
  <span class="inside">
    <span class="about">
      <span class="code">
        <!-- In one piece for those who read or copy it, in two halves for the eye -->
        <span aria-label={game.code} class="number ts" role="img">
          <span>{game.code.slice(0, 3)}</span><span>{game.code.slice(3)}</span>
        </span>
      </span>
      <span class="result ts">{game.state}</span>
      <span class="facts">{game.facts.join(" · ")}</span>
    </span>
    <button
      class="btn small"
      class:dark={action === "Watch"}
      class:mint={action === "Join"}
      {disabled}
      on:click
      type="button"
    >
      <span class="e">{action}</span>
    </button>
  </span>
</li>

<style>
  .result,
  .facts {
    white-space: nowrap;
  }
  @media (max-width: 359px) {
    .emblem > :global(.i) {
      width: 42px;
      height: 42px;
    }
    .ticket .result.result {
      font-size: 14px;
    }
    .ticket .facts.facts {
      font-size: 12px;
    }
  }
  /* smaller than those of Game history, which are two side by side and not three */
  @media (min-width: 1000px) {
    .ticket.ticket {
      min-height: 100px;
    }
    .ticket > .emblem.emblem {
      flex-basis: 74px;
    }
    .ticket > .inside.inside {
      padding-inline: 16px 14px;
    }
    .ticket .code.code {
      height: 31px;
    }
    .ticket .number.number {
      font-size: 25px;
    }
    .ticket .result.result {
      font-size: 16.5px;
      line-height: 20px;
    }
    .ticket .facts.facts {
      font-size: 13px;
      line-height: 17px;
    }
    .ticket .btn.btn {
      min-width: 88px;
      min-height: 46px;
      font-size: 20px;
    }
  }
</style>
