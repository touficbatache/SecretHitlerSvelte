<script lang="ts">
  /** ?team=fascist, &watching, &old, &failure, and &n=5 to 10 players, or ?players= like /design/table. */
  import { page } from "$app/stores"
  import Ending from "$lib/design/screens/Ending.svelte"
  import { askedPlayers, somebody } from "$lib/design/screens/previews/players"
  import type { Player } from "$lib/player"

  const LIBERALS: Player[] = [
    somebody("rim", "liberal_6", { self: true }),
    somebody("sambankman", "liberal_4"),
    somebody("seif", "liberal_5"),
    somebody("olivier", "liberal_1"),
    somebody("vivi", "liberal_3"),
    somebody("saba", "liberal_2"),
  ]
  const FASCISTS: Player[] = [
    somebody("phishman", "hitler"),
    somebody("loyloiloy", "fascist_frog"),
    somebody("dali", "fascist_lizard"),
    somebody("georges", "fascist_snake"),
  ]

  $: query = $page.url.searchParams
  $: isLiberal = query.get("team") !== "fascist"
  $: chosen = askedPlayers(query).map(([name, picture], index) =>
    somebody(name, picture ?? "liberal_1", { self: index === 0 }),
  )
  $: count = Number(query.get("n") ?? 6)
  $: fascists =
    chosen.length > 0
      ? chosen.filter(({ membership }) => membership === "fascist")
      : FASCISTS.slice(0, count < 7 ? 2 : count < 9 ? 3 : 4)
  $: liberals =
    chosen.length > 0
      ? chosen.filter(({ membership }) => membership === "liberal")
      : LIBERALS.slice(0, count - fascists.length)
</script>

<Ending
  failure={query.has("failure") ? "this is only a preview" : undefined}
  losers={isLiberal ? fascists : liberals}
  reason={isLiberal ? "Five liberal policies were enacted" : "Hitler was elected Chancellor"}
  team={isLiberal ? "liberal" : "fascist"}
  canPlayAgain={!query.has("watching") && !query.has("old")}
  leaveLabel={query.has("old") ? "Back" : "Leave"}
  winners={isLiberal ? liberals : fascists}
/>
