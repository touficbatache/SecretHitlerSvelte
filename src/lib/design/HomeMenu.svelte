<script lang="ts">
  /** The menu of the home page. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import MenuRow from "$lib/design/MenuRow.svelte"
  import Window from "$lib/design/Window.svelte"

  export let isStreamer: boolean = false
  /** The new setting is on its way. */
  export let isSavingStreamer: boolean = false
  /** Some browsers can't install the app, and it may be installed already. */
  export let canInstall: boolean = true

  type Line = "history" | "oldLook" | "rules" | "about" | "install" | "account" | "signOut"
  const dispatch: EventDispatcher<{ close: void; choose: Line; toggleStreamer: null }> =
    createEventDispatcher<{ close: void; choose: Line; toggleStreamer: null }>()
</script>

<Window on:close title="Menu">
  <div class="menu">
    <MenuRow class="low" icon="list" on:click={() => dispatch("choose", "history")}>
      Game history
    </MenuRow>
    <MenuRow
      bind:on={isStreamer}
      class="low"
      disabled={isSavingStreamer}
      icon="streamer"
      on:click={() => dispatch("toggleStreamer")}
    >
      Streamer mode: {isStreamer ? "on" : "off"}
    </MenuRow>
    <MenuRow class="low" icon="design" on on:click={() => dispatch("choose", "oldLook")}>
      New design (beta)
    </MenuRow>
    <hr class="dots" />
    <MenuRow class="low" icon="help" on:click={() => dispatch("choose", "rules")}>
      How to play
    </MenuRow>
    <MenuRow class="low" icon="info" on:click={() => dispatch("choose", "about")}>About</MenuRow>
    {#if canInstall}
      <MenuRow class="low" icon="install" on:click={() => dispatch("choose", "install")}>
        Install app
      </MenuRow>
    {/if}
    <hr class="dots" />
    <MenuRow class="low" icon="account" on:click={() => dispatch("choose", "account")}>
      My account
    </MenuRow>
    <MenuRow class="low" icon="leave" on:click={() => dispatch("choose", "signOut")}>
      Sign out
    </MenuRow>
  </div>
</Window>
