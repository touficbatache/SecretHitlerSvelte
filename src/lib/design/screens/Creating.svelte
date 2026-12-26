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
    <button aria-label="Back" class="stamp back" on:click={() => dispatch("back")} type="button">
      <Icon name="back" size={22} />
    </button>
    <p role="alert">Couldn't create the game: {failure}</p>
    <button class="btn small" on:click={() => dispatch("retry")} type="button">
      <span class="e">Try again</span>
    </button>
  {/if}
</Screen>

<style>
  .back {
    position: absolute;
    left: 20px;
    top: 16px;
  }
  @media (min-width: 900px) {
    .back {
      left: 30px;
      top: 28px;
    }
  }
</style>
