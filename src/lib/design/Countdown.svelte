<script lang="ts">
  /** The seconds left before the game goes on. Each new number comes up from below. */
  export let seconds: number
  /** In the middle of the screen, at the end of the intro. */
  export let isLarge: boolean = false
</script>

<span class="countdown" class:large={isLarge} role="timer">
  {#key seconds}<span>{seconds}</span>{/key}
</span>
