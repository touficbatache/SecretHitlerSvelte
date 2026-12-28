<script lang="ts">
  /**
   * /design/home, and ?out for a signed-out visitor. ?wins=7,5 are the wins as liberal and as fascist,
   * ?wins=loading and ?wins=none what shows without them, and ?name=vivi the nickname.
   */
  import { page } from "$app/stores"
  import type { HomeChoice } from "$lib/design/home_menu"
  import Home from "$lib/design/screens/Home.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"

  const isSignedIn: boolean = !$page.url.searchParams.has("out")

  const name: string = $page.url.searchParams.get("name") ?? "vivi"
  const wins: string = $page.url.searchParams.get("wins") ?? "7,5"
  const [liberal, fascist]: number[] = wins.split(",").map(Number)
  let isStreamer: boolean = false

  function choose({ detail }: CustomEvent<HomeChoice>) {
    openPreview(detail === "signOut" ? "home?out" : detail)
  }
</script>

<Home
  areWinsLoading={wins === "loading"}
  isSavingStreamer={false}
  {isSignedIn}
  {isStreamer}
  {name}
  on:choose={choose}
  on:create={() => openPreview(isSignedIn ? "create" : "signIn")}
  on:join={() => openPreview(isSignedIn ? "join" : "signIn")}
  on:toggleStreamer={() => (isStreamer = !isStreamer)}
  wins={wins.includes(",") ? { liberal, fascist } : undefined}
/>
