<script lang="ts">
  import { type Readable, readable } from "svelte/store"

  import { afterNavigate, goto } from "$app/navigation"
  import { page } from "$app/stores"
  import { codeOfKey } from "$lib/archive"
  import GameViewer from "$lib/components/GameViewer.svelte"
  import NothingHere from "$lib/components/NothingHere.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import Waiting from "$lib/design/screens/Waiting.svelte"
  import { rtdb } from "$lib/firebase"
  import { archivedGameStore, type GameData } from "$lib/game_data"
  import { usesNewLook } from "$lib/new_look"

  // An archived game, opened from the Game history: the last thing the player saw of it

  const key: string | undefined = $page.data.archivedKey
  const code: string | undefined = key && codeOfKey(key)

  const archivedGame: Readable<GameData | null | undefined> =
    key !== undefined ? archivedGameStore(() => rtdb, key) : readable(null)

  let isFromHistory: boolean = false
  afterNavigate(({ from }) => {
    isFromHistory = from?.route.id === "/history"
  })

  function leave() {
    if (isFromHistory) window.history.back()
    else goto("/history", { replaceState: true })
  }
</script>

{#if $archivedGame && code !== undefined}
  <GameViewer {code} {leave} leaveLabel="Back" store={archivedGame} />
{:else if $archivedGame === undefined}
  {#if usesNewLook()}
    <Waiting />
    <!-- OLD LOOK -->
  {:else}
    <PlayfulSpinner color="#fff" />
    <!-- END OF OLD LOOK -->
  {/if}
{:else}
  <NothingHere title="This game can't be opened" />
{/if}
