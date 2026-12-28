<script lang="ts">
  /**
   * Join game: /design/join, with ?streamer for a code that isn't shown while it is typed, and
   * ?games=none, no-join, no-watch, loading or failed.
   */
  import type { PublicGame } from "$lib/design/PublicGameTicket.svelte"
  import Join, { type ListName } from "$lib/design/screens/Join.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"

  const asked: URLSearchParams = new URLSearchParams(window.location.search)
  const games: string = asked.get("games") ?? ""
  const isEmpty: boolean = games === "none" || games === "failed"

  const JOINABLE: PublicGame[] = [
    { code: "806214", state: "4 of 10 players", facts: ["3m ago"] },
    { code: "275930", state: "7 of 10 players", facts: ["5m ago"] },
    { code: "193477", state: "1 of 10 players", facts: ["12m ago"] },
    { code: "530017", state: "9 of 10 players", facts: ["20m ago"] },
    { code: "281906", state: "3 of 10 players", facts: ["26m ago"] },
  ]
  const WATCHABLE: PublicGame[] = [
    { code: "640852", state: "In progress", facts: ["8 players", "26m ago"] },
    { code: "518306", state: "In progress", facts: ["10 players", "48m ago"] },
    { code: "960355", state: "In progress", facts: ["5 players", "1h ago"] },
    { code: "114790", state: "In progress", facts: ["7 players", "1h ago"] },
  ]

  let openList: ListName | undefined

  function back() {
    if (openList === undefined) openPreview("home")
    else openList = undefined
  }
</script>

<Join
  isCodeHidden={asked.has("streamer")}
  isLoadFailed={games === "failed"}
  joinable={games === "loading" ? undefined : isEmpty || games === "no-join" ? [] : JOINABLE}
  on:back={back}
  on:create={() => openPreview("create")}
  on:open={({ detail }) => (openList = detail)}
  {openList}
  watchable={games === "loading" ? undefined : isEmpty || games === "no-watch" ? [] : WATCHABLE}
/>
