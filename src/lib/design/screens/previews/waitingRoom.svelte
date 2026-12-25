<script lang="ts">
  /** ?players=3, ?guest, ?streamer, ?error, ?starting, ?leaving change what it shows. */
  import { page } from "$app/stores"
  import Rules from "$lib/components/Rules.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import WaitingRoom from "$lib/design/screens/WaitingRoom.svelte"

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

  let isPublic: boolean = false
  let isPublicAsked: boolean = false
  let isLeaveAsked: boolean = false
  let isRulesOpen: boolean = false
  let isCodeCopied: boolean = false
  let linkResult: "copied" | undefined = undefined

  function toggleVisibility() {
    if (asked.has("streamer") && !isPublic) isPublicAsked = true
    else isPublic = !isPublic
  }
</script>

<WaitingRoom
  bind:isLeaveAsked
  bind:isPublicAsked
  code="443135"
  {isCodeCopied}
  isCodeHidden={asked.has("streamer")}
  isLeaving={asked.has("leaving")}
  isOwner={!asked.has("guest")}
  {isPublic}
  isStarting={asked.has("starting")}
  {linkResult}
  on:askLeave={() => (isLeaveAsked = true)}
  on:copy={() => (isCodeCopied = true)}
  on:leave={() => openPreview("home")}
  on:makePublic={() => {
    isPublicAsked = false
    isPublic = true
  }}
  on:rules={() => (isRulesOpen = true)}
  on:share={() => (linkResult = "copied")}
  on:toggleVisibility={toggleVisibility}
  players={NAMES.slice(0, Number(asked.get("players") ?? 7)).map((name) => ({
    id: name,
    name,
    self: name === "phishman",
    isConnected: name !== "seif",
  }))}
  startError={asked.has("error") ? "Something went wrong" : ""}
/>
<Rules bind:open={isRulesOpen} gameType="sevenEight" />
