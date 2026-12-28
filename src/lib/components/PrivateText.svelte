<script lang="ts">
  /**
   * An email or a phone number of the player, inside a sentence or alone. In streamer mode, dots take
   * its place, and holding them shows it, like the game code. Every one that is shown has to go through
   * here, or through HIDDEN_TEXT where only a text fits: a title, a label or an error.
   */
  import { onDestroy } from "svelte"

  import { page } from "$app/stores"
  import { createHold, type Hold } from "$lib/hold"
  import { HIDDEN_TEXT } from "$lib/private_text"

  export let text: string
  /** Without it, the player's own setting. */
  export let isHidden: boolean | undefined = undefined

  let isHeld: boolean = false
  const hold: Hold = createHold((held) => (isHeld = held))
  onDestroy(() => hold.release())
</script>

{#if isHidden ?? $page.data.streamerModeEnabled === true}
  <button
    aria-label={isHeld ? text : "Hidden. Hold to show it"}
    on:mousedown={hold.press}
    on:touchstart|passive={hold.press}
    type="button">{isHeld ? text : HIDDEN_TEXT}<i aria-hidden="true" class:held={isHeld} /></button
  >
{:else}{text}{/if}

<style>
  button {
    display: inline;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    text-align: inherit;
    overflow-wrap: anywhere;
    cursor: pointer;
    /* a long press must not select it, or open the menu of the iPhone */
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
  i {
    display: inline-block;
    width: 1.1em;
    height: 1.1em;
    margin-left: 0.4em;
    vertical-align: -0.2em;
    background: currentColor;
    opacity: 0.75;
    -webkit-mask: url($lib/design/art/icons/hidden.svg) center / contain no-repeat;
    mask: url($lib/design/art/icons/hidden.svg) center / contain no-repeat;
  }
  .held {
    opacity: 0.35;
  }
</style>
