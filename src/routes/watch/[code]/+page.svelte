<script lang="ts">
  import { type Readable, readable } from "svelte/store"

  import { goto, replaceState } from "$app/navigation"
  import { page } from "$app/stores"
  import { historyPath } from "$lib/archive"
  import GameViewer from "$lib/components/GameViewer.svelte"
  import NothingHere from "$lib/components/NothingHere.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import Waiting from "$lib/design/screens/Waiting.svelte"
  import { rtdb } from "$lib/firebase"
  import { type GameData, watchedGameStore } from "$lib/game_data"
  import { liveReactions } from "$lib/live_reactions"
  import { usesNewLook } from "$lib/new_look"
  import type { Reactions } from "$lib/reactions"

  // A public game, for someone who isn't playing in it. This isn't one of the game routes (see
  // routing.ts): a spectator has no presence and never moves the game on.

  const code: string | undefined = $page.data.codeToWatch

  const watchedGame: Readable<GameData | null | undefined> =
    code !== undefined ? watchedGameStore(() => rtdb, code) : readable(null)
  const reactions: Reactions = liveReactions(() => rtdb, readable(code))

  // Once it's archived, the code may be another game's: the address becomes the archived game's, for
  // when the page is opened again
  $: archivedKey = $watchedGame?.place === "archived" ? $watchedGame.key : undefined
  $: if (archivedKey !== undefined) replaceState(historyPath(archivedKey), {})
</script>

{#if $watchedGame && code !== undefined}
  <GameViewer {code} leave={() => goto("/")} {reactions} store={watchedGame} />
{:else if $watchedGame === undefined}
  {#if usesNewLook()}
    <Waiting />
    <!-- OLD LOOK -->
  {:else}
    <PlayfulSpinner color="#fff" />
    <!-- END OF OLD LOOK -->
  {/if}
{:else}
  <NothingHere title="This game isn't open to spectators" />
{/if}
