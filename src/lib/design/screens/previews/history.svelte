<script lang="ts">
  import History, { type HistoryGame } from "$lib/design/screens/History.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import { createHold, type Hold } from "$lib/hold"

  // [Its code, how many players it had, when, and who won]
  const OLD_GAMES: HistoryGame[] = (
    [
      ["538204", 6, "Oct 2026", "liberal win"],
      ["418460", 8, "Oct 2026", "fascist win"],
      ["375816", 7, "Sep 2026", "liberal win"],
      ["290643", 5, "Sep 2026", "liberal win"],
      ["846120", 9, "Aug 2026", "fascist win"],
    ] as const
  ).map(([code, players, date, result]) => ({
    code,
    createdAt: 0,
    facts: [`${players} players`, date],
    result,
    isPublic: false,
    isArchived: true,
  }))
  const GAMES: HistoryGame[] = [
    {
      code: "620481",
      createdAt: 0,
      facts: ["6 players", "Dec 2026"],
      result: "ongoing",
      phase: "presidential power",
      isPublic: true,
      isArchived: false,
    },
    {
      code: "281906",
      createdAt: 0,
      facts: ["1 player", "Dec 2026"],
      result: "not started",
      isPublic: false,
      isArchived: false,
    },
    {
      code: "715302",
      createdAt: 0,
      facts: ["7 players", "Dec 2026"],
      result: "fascist win",
      isPublic: true,
      isArchived: false,
    },
    {
      code: "902417",
      createdAt: 0,
      facts: ["8 players", "Nov 2026"],
      result: "fascist win",
      isPublic: false,
      isArchived: true,
    },
    {
      code: "664208",
      createdAt: 0,
      facts: ["5 players", "Nov 2026"],
      result: "never finished",
      isPublic: false,
      isArchived: true,
    },
    {
      code: "530017",
      createdAt: 0,
      facts: ["10 players", "Oct 2026"],
      result: "liberal win",
      isPublic: true,
      isArchived: true,
    },
    ...OLD_GAMES,
  ]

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
          games: GAMES,
        },
  )}
  on:back={() => openPreview("home")}
  on:copy={({ detail }) => (copiedCode = detail)}
  on:create={() => openPreview("create")}
  on:join={() => openPreview("join")}
  on:open={({ detail }) =>
    detail.isArchived
      ? openPreview(`ending?old&team=${detail.result === "fascist win" ? "fascist" : "liberal"}`)
      : (isErrorOpen = true)}
  press={hold.press}
  release={hold.release}
/>
