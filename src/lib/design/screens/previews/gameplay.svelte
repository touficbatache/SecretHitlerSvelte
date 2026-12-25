<script lang="ts">
  /** The game's real page, with a made-up game: /design/gameplay?design=new&phase=election_voting */
  import { setContext } from "svelte"
  import { readable, writable } from "svelte/store"

  import Gameplay from "../../../../routes/gameplay/+page.svelte"

  import { page } from "$app/stores"
  import { previewGame } from "$lib/design/screens/previews/table_game"
  import type { GameSubStatus } from "$lib/phase"

  const query: URLSearchParams = $page.url.searchParams

  setContext(
    "gameData",
    readable(previewGame((query.get("phase") ?? "election_voting") as GameSubStatus, query)),
  )
  setContext("contentOverflow", writable(false))
  setContext("contentShiftRight", writable(false))
</script>

<div class="w-full h-dvh"><Gameplay /></div>
