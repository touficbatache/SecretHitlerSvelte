<script lang="ts">
  /**
   * A policy board with its played cards. It takes the width of its parent. A tap opens it as large
   * as the screen allows: on a phone held upright it lies on its side, to use the whole height.
   */
  import Overlay from "$lib/components/Overlay.svelte"
  import Icon from "$lib/design/Icon.svelte"

  export let team: "liberal" | "fascist"
  export let policies: number = 0
  /** Players in the game, 5 to 10: the powers on the fascist board depend on it. */
  export let players: number = 5
  /** The last card was just played: it drops onto the board and keeps a golden edge. */
  export let isNew: boolean = false
  /** It flew there from the hand of the government (see moves.ts): it doesn't drop too. */
  export let isLanded: boolean = false

  // The browser puts it over everything, wherever the board is, keeps the keyboard in it, and gives
  // it back to the button that opened it
  let dialog: HTMLDialogElement
  let isLarge: boolean = false

  function enlarge() {
    isLarge = true
    if (!dialog.open) dialog.showModal()
  }

  function shrink() {
    isLarge = false
  }

  /** The dialog holds the window until it has closed. A tap may have opened it again by then. */
  function closeDialog() {
    if (!isLarge) dialog?.close()
  }

  $: spaces = team === "liberal" ? 5 : 6
  $: size = players <= 6 ? "p56" : players <= 8 ? "p78" : "p910"
  $: look = team === "liberal" ? "liberal" : `fascist ${size}`
  $: label = `${
    team === "liberal" ? "Liberal" : "Fascist"
  } board: ${policies} of ${spaces} policies`
  // Another number makes new cards, so that the one just played drops each time
  $: cards = Array.from({ length: Math.min(policies, spaces) }, (_: unknown, index: number) => ({
    key: isNew && index === policies - 1 ? `new-${policies}` : `${index}`,
    isNew: isNew && index === policies - 1,
  }))
</script>

<button aria-label="{label}. Enlarge" class="open" data-glide on:click={enlarge} type="button">
  <span class="board {look}" data-board={team}>
    {#each cards as card (card.key)}<i class:landed={isLanded} class:new={card.isNew} />{/each}
  </span>
</button>

<!-- A tap anywhere closes it. From the keyboard: Escape, or the button -->
<!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
<dialog
  aria-label={label}
  bind:this={dialog}
  on:cancel|preventDefault={shrink}
  on:click={shrink}
  on:close={() => (isLarge = false)}
>
  {#if isLarge}
    <Overlay
      classes="absolute inset-0"
      onClosed={closeDialog}
      veilClasses="absolute inset-0 bg-black/[0.85]"
      windowClasses="absolute inset-0"
    >
      <div class="large {team}-large">
        <div class="board {look}">
          {#each cards as card (card.key)}<i />{/each}
        </div>
      </div>
      <button aria-label="Close" class="stamp" type="button"><Icon name="close" size={22} /></button
      >
    </Overlay>
  {/if}
</dialog>

<style>
  .open {
    display: block;
    width: 100%;
    border-radius: 4px;
    cursor: zoom-in;
    touch-action: manipulation;
  }

  .open:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 5px;
  }

  dialog {
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    cursor: zoom-out;
  }

  /* Overlay darkens the page */
  dialog::backdrop {
    background: none;
  }

  /* --long and --short: the room along and across the board */
  .large {
    --long: calc(100vw - 32px);
    --short: calc(100dvh - 150px);
    position: absolute;
    left: 50%;
    top: 50%;
    width: min(var(--long), var(--short) * var(--ratio), 1400px);
    transform: translate(-50%, -50%);
  }

  .liberal-large {
    --ratio: 2.52;
  }

  .fascist-large {
    --ratio: 2.63;
  }

  .stamp {
    position: absolute;
    right: 16px;
    top: 16px;
  }

  @media (orientation: portrait) and (max-width: 640px) {
    .large {
      --long: calc(100dvh - 130px);
      --short: calc(100vw - 24px);
      transform: translate(-50%, -50%) translateY(24px) rotate(90deg);
    }
  }

  @media (orientation: landscape) and (max-height: 500px) {
    .large {
      --long: calc(100vw - 130px);
      --short: calc(100dvh - 24px);
    }
  }
</style>
