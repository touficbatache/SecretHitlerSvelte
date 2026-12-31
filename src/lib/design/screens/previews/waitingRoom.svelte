<script lang="ts">
  /** ?players=3, or their names like /design/table, ?public, ?guest, ?streamer, ?error, ?starting, ?leaving, ?closed change what it shows. */
  import { page } from "$app/stores"
  import Rules from "$lib/components/Rules.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import { askedPlayers } from "$lib/design/screens/previews/players"
  import WaitingRoom from "$lib/design/screens/WaitingRoom.svelte"
  import { createTimers, type Timers } from "$lib/timers"

  const NAMES: string[] = [
    "phishman",
    "sambankman",
    "seif",
    "loyloiloy",
    "olivier",
    "vivi",
    "rim",
    "saba",
    "dali",
    "georges",
  ]
  const asked: URLSearchParams = $page.url.searchParams

  const chosen: string[] = askedPlayers(asked).map(([name]) => name)
  const names: string[] =
    chosen.length > 0 ? chosen : NAMES.slice(0, Number(asked.get("players") ?? 7))

  let isPublic: boolean = asked.has("public")
  let isPublicAsked: boolean = false
  let isLeaveAsked: boolean = false
  let isRulesOpen: boolean = false
  let isCodeCopied: boolean = false
  let linkResult: "copied" | undefined = undefined

  const timers: Timers = createTimers()

  function copyCode() {
    isCodeCopied = true
    timers.setTimeout(() => (isCodeCopied = false), 2000)
  }

  function shareLink() {
    linkResult = "copied"
    timers.setTimeout(() => (linkResult = undefined), 2000)
  }

  function toggleVisibility() {
    if (asked.has("streamer") && !isPublic) isPublicAsked = true
    else isPublic = !isPublic
  }
</script>

<WaitingRoom
  bind:isLeaveAsked
  bind:isPublicAsked
  code="620481"
  {isCodeCopied}
  isCodeHidden={asked.has("streamer")}
  isClosed={asked.has("closed")}
  isLeaving={asked.has("leaving")}
  isOwner={!asked.has("guest")}
  {isPublic}
  isStarting={asked.has("starting")}
  {linkResult}
  on:askLeave={() => (isLeaveAsked = true)}
  on:copy={copyCode}
  on:create={() => openPreview("create")}
  on:home={() => openPreview("home")}
  on:leave={() => openPreview("home")}
  on:makePublic={() => {
    isPublicAsked = false
    isPublic = true
  }}
  on:rules={() => (isRulesOpen = true)}
  on:share={shareLink}
  on:toggleVisibility={toggleVisibility}
  ownerName={names[asked.has("guest") ? 1 : 0]}
  players={names.map((name) => ({
    id: name,
    name,
    self: name === names[0],
    isConnected: name !== "seif",
  }))}
  startError={asked.has("error") ? "Something went wrong" : ""}
/>
<Rules bind:open={isRulesOpen} gameType="sevenEight" />
