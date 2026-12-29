<script lang="ts">
  /** My profile: /design/profile, with ?wins= and ?name= like /design/home. */
  import Home from "$lib/design/screens/previews/home.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import Profile from "$lib/design/screens/Profile.svelte"
  import { cleanNickname, nicknameProblem } from "$lib/nickname"

  const query: URLSearchParams = new URLSearchParams(window.location.search)
  const wins: string = query.get("wins") ?? "7,5"
  const [liberal, fascist]: number[] = wins.split(",").map(Number)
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
  on:close={() => openPreview("home")}
  on:history={() => openPreview("history")}
  {saveName}
  wins={wins.includes(",") ? { liberal, fascist } : undefined}
/>
