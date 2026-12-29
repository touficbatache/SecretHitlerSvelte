<script lang="ts">
  import type { PageData } from "./$types"

  import { goto } from "$app/navigation"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import { setUserName } from "$lib/firebase"
  import { cleanNickname, nicknameProblem } from "$lib/nickname"
  import { playerWins } from "$lib/player_wins"

  export let data: PageData

  function close() {
    // Going back from the home page doesn't open this again
    goto("/", { replaceState: true })
  }

  /** Saves the nickname, and resolves to why it couldn't, or to "". */
  async function saveName(typed: string): Promise<string> {
    const nickname: string = cleanNickname(typed)
    const problem: string | undefined = nicknameProblem(nickname, data.user?.googleName)
    if (problem !== undefined) return problem
    if (nickname === data.user?.name || (await setUserName(nickname))) return ""
    return "Couldn't save your nickname. Try again."
  }
</script>

{#if data.user !== undefined}
  {#await import("$lib/design/screens/Profile.svelte") then { default: Profile }}
    <Profile
      areWinsLoading={$playerWins.isLoading}
      name={data.user.name ?? ""}
      on:close={close}
      on:history={() => goto("/history")}
      {saveName}
      wins={$playerWins.wins}
    />
  {:catch}
    <LoadFailed />
  {/await}
{/if}
