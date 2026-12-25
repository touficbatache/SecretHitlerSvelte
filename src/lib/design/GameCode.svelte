<script lang="ts">
  /** The six digits of a game: small in a list, large in the Waiting room and Game info. */
  export let code: string
  /** Dots instead of the digits: in streamer mode, and for the games you can join. */
  export let isHidden: boolean = false
  export let isLarge: boolean = false
</script>

<span aria-label={isHidden ? "Hidden code" : code} class="digits" class:large={isLarge} role="img">
  {#each code as digit}
    <span class="digit" class:small={!isLarge}>{isHidden ? "•" : digit}</span>
  {/each}
</span>
