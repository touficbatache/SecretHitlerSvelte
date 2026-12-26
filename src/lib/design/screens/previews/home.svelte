<script lang="ts">
  /** /design/home, and ?out for a signed-out visitor. */
  import { page } from "$app/stores"
  import type { HomeChoice } from "$lib/design/home_menu"
  import Home from "$lib/design/screens/Home.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"

  const isSignedIn: boolean = !$page.url.searchParams.has("out")

  let name: string = "vivi"
  let savedName: string = "vivi"
  let isStreamer: boolean = false

  function choose({ detail }: CustomEvent<HomeChoice>) {
    openPreview(detail === "signOut" ? "home?out" : detail)
  }
</script>

<Home
  bind:name
  isSavingName={false}
  isSavingStreamer={false}
  {isSignedIn}
  {isStreamer}
  nameError=""
  on:choose={choose}
  on:create={() => openPreview(isSignedIn ? "create" : "signIn")}
  on:join={() => openPreview(isSignedIn ? "join" : "signIn")}
  on:save={() => (savedName = name)}
  on:toggleStreamer={() => (isStreamer = !isStreamer)}
  {savedName}
/>
