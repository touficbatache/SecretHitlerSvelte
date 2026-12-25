<script lang="ts">
  /** While a game is being created, or once it couldn't be. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Icon from "$lib/design/Icon.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"

  export let failure: string | undefined = undefined

  const dispatch: EventDispatcher<{ back: null; retry: null }> = createEventDispatcher<{
    back: null
    retry: null
  }>()
</script>

<Screen isCentered>
  {#if failure === undefined}
    <p class="waiting large" role="status"><Icon name="spinner" size={52} />Creating game...</p>
  {:else}
    <p role="alert">Couldn't create the game: {failure}</p>
    <div class="buttons">
      <button class="btn small dark" on:click={() => dispatch("back")} type="button">
        <span class="e">Back</span>
      </button>
      <button class="btn small" on:click={() => dispatch("retry")} type="button">
        <span class="e">Try again</span>
      </button>
    </div>
  {/if}
</Screen>

<style>
  .buttons {
    display: flex;
    gap: 16px;
  }
</style>
