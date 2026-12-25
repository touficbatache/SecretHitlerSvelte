<script lang="ts">
  /** ?role=fascist or hitler, ?step=1 to 4, &short. */
  import { page } from "$app/stores"
  import { serverNow } from "$lib/clock"
  import Intro from "$lib/design/screens/Intro.svelte"
  import { somebody } from "$lib/design/screens/previews/players"
  import type { IntroFascist } from "$lib/teams"

  const PICTURES: Record<string, string> = {
    liberal: "liberal_6",
    fascist: "fascist_frog",
    hitler: "hitler",
  }

  $: query = $page.url.searchParams
  $: role = query.get("role") ?? "liberal"
  $: isHitler = role === "hitler"

  let fascists: IntroFascist[]
  $: fascists = [
    { picture: "hitler", name: isHitler ? "rim" : "phishman" },
    { picture: "fascist_frog", name: isHitler ? undefined : "rim" },
    { picture: "fascist_lizard", name: isHitler ? undefined : "sambankman" },
    { picture: "fascist_snake", name: isHitler ? undefined : "loyloiloy" },
  ]
</script>

<Intro
  {fascists}
  isShort={query.has("short")}
  player={somebody("rim", PICTURES[role], { self: true })}
  step={Number(query.get("step") ?? 1)}
  until={serverNow() + 4000}
/>
