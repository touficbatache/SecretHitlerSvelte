<script lang="ts">
  import History from "$lib/design/screens/History.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"

  let isErrorOpen: boolean = false
  let copiedCode: string | undefined
</script>

<History
  bind:isErrorOpen
  {copiedCode}
  error="this is only a preview"
  hasHiddenCodes={window.location.search.includes("streamer")}
  list={Promise.resolve(
    window.location.search.includes("empty")
      ? { games: [] }
      : window.location.search.includes("failed")
      ? { games: [], failure: "Couldn't reach the server." }
      : {
          games: [
            {
              code: "443135",
              facts: ["6 players", "Dec 2026"],
              result: "ongoing",
              phase: "presidential power",
              isPublic: true,
              isArchived: false,
            },
            {
              code: "281906",
              facts: ["1 player", "Dec 2026"],
              result: "not started",
              isPublic: false,
              isArchived: false,
            },
            {
              code: "902417",
              facts: ["8 players", "Nov 2026"],
              result: "fascist win",
              isPublic: false,
              isArchived: true,
            },
            {
              code: "530017",
              facts: ["10 players", "Oct 2026"],
              result: "liberal win",
              isPublic: true,
              isArchived: true,
            },
          ],
        },
  )}
  on:back={() => openPreview("home")}
  on:copy={({ detail }) => (copiedCode = detail)}
  on:rejoin={() => (isErrorOpen = true)}
  press={() => undefined}
/>
