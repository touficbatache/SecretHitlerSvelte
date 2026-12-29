<script lang="ts">
  /** My profile: the player's nickname, which they can change, their wins, and the way to their games. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import AccountFrame from "$lib/design/AccountFrame.svelte"
  import NicknameBox from "$lib/design/NicknameBox.svelte"
  import WinsBanners from "$lib/design/WinsBanners.svelte"
  import type { Wins } from "$lib/wins"

  export let isPage: boolean = false
  export let name: string
  /** Undefined while they aren't known. */
  export let wins: Wins | undefined
  export let areWinsLoading: boolean = false
  /** Whether screen readers start from its title. Not in the gallery, which has several. */
  export let takesFocus: boolean = false

  type Action = "editName" | "history" | "close"
  const dispatch: EventDispatcher<{ choose: Action }> = createEventDispatcher<{ choose: Action }>()
</script>

<AccountFrame {isPage} on:close={() => dispatch("choose", "close")} {takesFocus} title="My profile">
  <NicknameBox {name} on:click={() => dispatch("choose", "editName")} />
  <WinsBanners isLoading={areWinsLoading} {wins} />
  <button class="btn dark thin" on:click={() => dispatch("choose", "history")} type="button"
    ><span class="e">Show game history</span></button
  >
</AccountFrame>
