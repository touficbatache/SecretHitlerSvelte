<script lang="ts">
  import History, { type HistoryGame } from "$lib/design/screens/History.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import { createHold, type Hold } from "$lib/hold"

  const OLD_GAMES: HistoryGame[] = ["538833", "418467", "365879"].map((code) => ({
    code,
    facts: ["5 players", "Oct 2026"],
    result: "liberal win",
    isPublic: false,
    isArchived: true,
  }))

  let isErrorOpen: boolean = false
  let copiedCode: string | undefined

  let isRevealed: boolean = false
  const hold: Hold = createHold((held: boolean) => (isRevealed = held))
</script>

<History
  bind:isErrorOpen
  {copiedCode}
  error="this is only a preview"
  hasHiddenCodes={window.location.search.includes("streamer")}
  {isRevealed}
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
              code: "752915",
              facts: ["7 players", "Dec 2026"],
              result: "fascist win",
              isPublic: true,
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
            ...OLD_GAMES,
          ],
        },
  )}
  on:back={() => openPreview("home")}
  on:copy={({ detail }) => (copiedCode = detail)}
  on:create={() => openPreview("create")}
  on:join={() => openPreview("join")}
  on:rejoin={() => (isErrorOpen = true)}
  press={hold.press}
  release={hold.release}
/>
