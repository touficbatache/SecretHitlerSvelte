<script lang="ts">
  /**
   * My profile: /design/profile, with ?wins= and ?name= like /design/home. ?stats=few, none, loading or
   * failed are the other statistics, and ?view=leaderboard or ?player=Emma what opens from it.
   */
  import Home from "$lib/design/screens/previews/home.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import {
    FIRST_GAMES,
    MANY_GAMES,
    NO_GAMES,
    THEIR_RECORD,
  } from "$lib/design/screens/previews/stats"
  import Profile from "$lib/design/screens/Profile.svelte"
  import { cleanNickname, nicknameProblem } from "$lib/nickname"
  import { type PlayerRecord, type Stats, winsOf } from "$lib/stats"

  const query: URLSearchParams = new URLSearchParams(window.location.search)
  const EXAMPLES: Record<string, Stats | "failed" | undefined> = {
    many: MANY_GAMES,
    few: FIRST_GAMES,
    none: NO_GAMES,
    failed: "failed",
    loading: undefined,
  }
  const stats: Stats | "failed" | undefined = EXAMPLES[query.get("stats") ?? "many"]
  const { liberal: ownLiberal, fascist: ownFascist } = winsOf(
    (typeof stats === "object" ? stats : MANY_GAMES).record,
  )
  const wins: string = query.get("wins") ?? `${ownLiberal},${ownFascist}`
  const [liberal, fascist]: number[] = wins.split(",").map(Number)

  /** What was opened, the last one on top. */
  let steps: { view: "leaderboard" | "player"; playerId?: string }[] = query.has("player")
    ? [{ view: "player", playerId: query.get("player") ?? "" }]
    : query.has("view")
    ? [{ view: "leaderboard" }]
    : []
  $: step = steps[steps.length - 1]
  const record: PlayerRecord | undefined = query.has("loading") ? undefined : THEIR_RECORD

  function choose({
    detail,
  }: CustomEvent<"history" | "leaderboard" | "create" | "retry" | "close">) {
    if (detail === "leaderboard") steps = [...steps, { view: "leaderboard" }]
    else if (detail !== "retry") openPreview(detail === "close" ? "home" : detail)
  }
  let name: string = query.get("name") ?? "vivi"

  /** With the texts of the app: "x" is refused, as too short. */
  async function saveName(nickname: string): Promise<string> {
    const problem: string | undefined = nicknameProblem(cleanNickname(nickname), undefined)
    if (problem === undefined) name = cleanNickname(nickname)
    return problem ?? ""
  }
</script>

<div class="contents" inert><Home /></div>
<Profile
  areWinsLoading={wins === "loading"}
  {name}
  on:back={() => (steps = steps.slice(0, -1))}
  on:choose={choose}
  on:player={({ detail }) => (steps = [...steps, { view: "player", playerId: detail }])}
  playerId={step?.playerId}
  {record}
  {saveName}
  {stats}
  view={step?.view}
  wins={wins.includes(",") ? { liberal, fascist } : undefined}
/>
