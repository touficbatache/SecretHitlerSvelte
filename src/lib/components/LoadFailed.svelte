<script lang="ts">
  /**
   * In place of a screen of the new look that couldn't be downloaded. It opens the page again
   * rather than only asking for the file again: some browsers remember that a file failed, and
   * after an update the old file may be gone. Nothing of the new look is used here, as it may be
   * what is missing.
   */
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
</script>

<div
  class="w-full h-full flex flex-col justify-center items-center gap-5 px-6 text-center text-lg md:text-xl"
>
  <span role="alert">Couldn't load this page. Check your connection.</span>
  <PlayfulButton on:click={() => window.location.reload()} size="small">Try again</PlayfulButton>
</div>
