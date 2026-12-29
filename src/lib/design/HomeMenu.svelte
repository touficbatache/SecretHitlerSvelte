<script lang="ts">
  /** The menu of the home page on a phone. A computer has these lines at the top of its page. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import type { HomeChoice } from "$lib/design/home_menu"
  import MenuRow from "$lib/design/MenuRow.svelte"
  import { setNewLook } from "$lib/new_look"

  export let isSignedIn: boolean = true
  export let isStreamer: boolean = false
  /** The new setting is on its way. */
  export let isSavingStreamer: boolean = false

  const dispatch: EventDispatcher<{ choose: HomeChoice; toggleStreamer: null }> =
    createEventDispatcher<{ choose: HomeChoice; toggleStreamer: null }>()
</script>

<div aria-label="Menu" class="panel drop" role="group">
  {#if isSignedIn}
    <MenuRow class="plain" icon="account" on:click={() => dispatch("choose", "profile")}>
      My profile
    </MenuRow>
    <hr class="dots" />
    <MenuRow
      bind:on={isStreamer}
      class="plain"
      disabled={isSavingStreamer}
      icon="streamer"
      on:click={() => dispatch("toggleStreamer")}
    >
      Streamer mode
    </MenuRow>
  {:else}
    <MenuRow class="plain" icon="account" on:click={() => dispatch("choose", "signIn")}>
      Sign in
    </MenuRow>
    <MenuRow class="plain" icon="help" on:click={() => dispatch("choose", "rules")}>
      How to play
    </MenuRow>
    <hr class="dots" />
  {/if}
  <!-- Beta switch: goes away with today's look -->
  <MenuRow class="plain" icon="design" on on:click={() => setNewLook(false)}>
    New design (beta)
  </MenuRow>
  <!-- End of the beta switch -->
  {#if isSignedIn}
    <hr class="dots" />
    <MenuRow class="plain" icon="help" on:click={() => dispatch("choose", "rules")}>
      How to play
    </MenuRow>
    <MenuRow class="plain" icon="settings" on:click={() => dispatch("choose", "account")}>
      Account settings
    </MenuRow>
    <MenuRow class="plain" icon="leave" on:click={() => dispatch("choose", "signOut")}>
      Sign out
    </MenuRow>
  {/if}
</div>
