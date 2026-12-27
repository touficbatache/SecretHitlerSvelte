<script lang="ts">
  /**
   * What the bar under the boards says. While its player is away, "Reconnecting…" takes its place. The
   * text keeps its room meanwhile, so the boards above don't move.
   */
  import type { Readable } from "svelte/store"

  import Icon from "$lib/design/Icon.svelte"
  import { barReconnectingText, getReconnecting } from "$lib/design/reconnecting"
  import type { Player } from "$lib/player"

  export let id: string | undefined = undefined
  export let text: string
  /** Who the bar shows. */
  export let actor: Player | undefined = undefined

  const reconnecting: Readable<readonly Player[]> = getReconnecting()

  let away: string | undefined
  $: away = barReconnectingText($reconnecting, actor)
</script>

<div class="text" class:away={away !== undefined}>
  <p class="question ts" {id} role="status">{text}</p>
  <p class="ts wait" role="status">
    {#if away !== undefined}<Icon name="spinner" size={20} /><span>{away}</span>{/if}
  </p>
</div>

<style>
  .text {
    display: grid;
  }
  .text > p {
    grid-area: 1/1;
  }
  /* The whole width: the stamps are higher, next to the seal */
  .text > .question.question {
    margin-inline: -48px;
    padding: 0;
    white-space: normal;
    text-wrap: balance;
  }
  /* The stamps are elsewhere in the panel of a computer */
  @media (min-width: 900px) and (orientation: landscape) {
    .text > .question.question {
      margin-inline: 0;
    }
  }
  .away > .question {
    visibility: hidden;
  }
  .wait {
    display: flex;
    align-items: center;
    align-self: center;
    justify-content: center;
    gap: 9px;
    margin: 0;
    color: var(--amber);
    font-size: calc(14.5px + 2 * var(--g));
    line-height: 1.2;
  }
</style>
