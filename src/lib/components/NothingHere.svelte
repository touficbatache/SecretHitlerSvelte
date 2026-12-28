<script lang="ts">
  /** In place of a game that can't be shown: why, and the way home. */
  import { goto } from "$app/navigation"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
</script>

<div
  class="w-full h-full flex flex-col justify-center items-center gap-5 px-6 text-center text-lg md:text-xl"
>
  <span role="alert"><slot /></span>
  <PlayfulButton on:click={() => goto("/")} size="small">Home</PlayfulButton>
</div>
