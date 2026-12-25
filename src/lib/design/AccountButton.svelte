<script lang="ts">
  /** A button of the screens about the player's account: what PlayfulButton is there. */
  export let btn: HTMLButtonElement | undefined = undefined
  export let enabled: boolean = true
  /** Matters less than the cream one next to it. */
  export let isDark: boolean = false
  export let isGoogle: boolean = false
</script>

<button
  bind:this={btn}
  class="btn thin fit"
  class:dark={isDark}
  disabled={!enabled}
  on:click
  on:mousedown
  on:mouseup
  on:touchend
  on:touchstart
  {...$$restProps}
>
  {#if isGoogle}<i aria-hidden="true" class="google-logo" />{/if}
  <span class="e"><slot /></span>
</button>

<style>
  /* the longest label has to keep its one line on a small phone */
  .btn.thin.fit {
    min-height: 54px;
    padding: 8px 10px;
    font-size: clamp(17.5px, 5.6vw, 24px);
  }
</style>
