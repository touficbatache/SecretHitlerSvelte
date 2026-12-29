<script lang="ts">
  import { onMount } from "svelte"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import ElevatedText from "$lib/components/ElevatedText.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import Waiting from "$lib/design/screens/Waiting.svelte"
  import { usesNewLook } from "$lib/new_look"

  onMount(() => {
    // From the waiting room, the layout moves the player on to the game's current page
    goto($page.data.gameCode === undefined ? "/" : "/waitingRoom", { replaceState: true })
  })
</script>

{#if usesNewLook()}
  <Waiting text={"You're already in a game\nReconnecting..."} />
  <!-- OLD LOOK -->
{:else}
  <div class="w-full h-full flex flex-col justify-center items-center gap-5 px-6">
    <PlayfulSpinner color="#fff" />

    <ElevatedText class="text-xl md:text-2xl text-center" weight="extrabold">
      You're already in a game
      <br />
      Reconnecting...
    </ElevatedText>
  </div>
  <!-- END OF OLD LOOK -->
{/if}
