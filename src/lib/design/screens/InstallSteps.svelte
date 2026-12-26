<script lang="ts">
  /** How to add the app to the Home Screen, where the browser can't do it: iPhones and iPads. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Over from "$lib/design/screens/Over.svelte"
  import Window from "$lib/design/Window.svelte"

  const dispatch: EventDispatcher<{ close: null }> = createEventDispatcher<{ close: null }>()
</script>

<Over label="Install app" on:close={() => dispatch("close")}>
  <Window on:close={() => dispatch("close")} title="Install app">
    <p>Tap Share, then “Add to Home Screen”, to play it like an app.</p>
  </Window>
</Over>

<style>
  p {
    margin: 0;
    padding: 18px 4px 10px;
    font-size: 19px;
    line-height: 1.4;
    text-align: center;
    text-wrap: balance;
  }
</style>
