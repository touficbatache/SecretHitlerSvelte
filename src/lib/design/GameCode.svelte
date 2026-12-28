<script lang="ts">
  /** The six digits of a game, in the Waiting room and Game info. */
  export let code: string
  /** Dots instead of the digits, in streamer mode. */
  export let isHidden: boolean = false
</script>

<span aria-label={isHidden ? "Hidden code" : code} class="digits" role="img">
  {#each code as digit}
    <span class="digit">{isHidden ? "•" : digit}</span>
  {/each}
</span>
