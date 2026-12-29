<script lang="ts">
  /** The wheel in the middle of a page that waits, over what it waits for. */
  import Icon from "$lib/design/Icon.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"

  /** Without a text, the page only opens: a change of page waits a little for what comes in its place. */
  export let text: string | undefined = undefined
</script>

<Screen isCentered>
  <p
    aria-label={text === undefined ? "Loading" : undefined}
    class="waiting large"
    data-loading={text === undefined ? "" : undefined}
    role="status"
  >
    <Icon name="spinner" size={52} />{#if text !== undefined}<span>{text}</span>{/if}
  </p>
</Screen>

<style>
  /* a text can have two lines */
  span {
    white-space: pre-line;
  }
</style>
