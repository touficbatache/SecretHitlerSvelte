<script lang="ts">
  /**
   * My profile, over the home page: a window on a computer, and a page on a phone. The nickname is
   * changed in another window over it. What it does is in routes/(home)/profile.
   */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { isDesktop } from "$lib/design/desktop"
  import ProfileWindow from "$lib/design/ProfileWindow.svelte"
  import EditNickname from "$lib/design/screens/EditNickname.svelte"
  import Over from "$lib/design/screens/Over.svelte"
  import type { Wins } from "$lib/wins"

  export let name: string
  /** Undefined while they aren't known. */
  export let wins: Wins | undefined
  export let areWinsLoading: boolean = false
  /** Saves the nickname, and resolves to why it couldn't, or to "". */
  export let saveName: (nickname: string) => Promise<string>

  const dispatch: EventDispatcher<{ history: null; close: null }> = createEventDispatcher<{
    history: null
    close: null
  }>()

  let isEditing: boolean = false

  function choose({ detail }: CustomEvent<"editName" | "history" | "close">) {
    if (detail === "editName") isEditing = true
    else dispatch(detail)
  }
</script>

{#if $isDesktop}
  <Over canDismiss={!isEditing} label="My profile" on:close width={440}>
    <div class="contents" inert={isEditing}>
      <ProfileWindow {areWinsLoading} {name} on:choose={choose} takesFocus {wins} />
    </div>
  </Over>
{:else}
  <div class="new-look page" inert={isEditing}>
    <ProfileWindow {areWinsLoading} isPage {name} on:choose={choose} takesFocus {wins} />
  </div>
{/if}
{#if isEditing}
  <EditNickname {name} on:close={() => (isEditing = false)} save={saveName} />
{/if}

<style>
  .page {
    position: fixed;
    inset: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
    background: var(--page);
  }
</style>
