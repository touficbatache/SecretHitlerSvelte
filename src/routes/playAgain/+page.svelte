<script lang="ts">
  import { onMount } from "svelte"

  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import * as ApiClient from "$lib/api_client"
  import type { GameplayApiResponse } from "$lib/api_client"
  import ElevatedText from "$lib/components/ElevatedText.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import Notice from "$lib/design/screens/Notice.svelte"
  import Waiting from "$lib/design/screens/Waiting.svelte"
  import { refreshAccount } from "$lib/firebase"
  import { usesNewLook } from "$lib/new_look"
  import { createTimers, type Timers } from "$lib/timers"

  // Opened by the end screen when something is missing from the player's account: the layout asks
  // for it here, then they go on to the next game. The finished game is the one this device
  // remembers, never one in the address.

  const timers: Timers = createTimers()

  /** Why the next game couldn't be joined, if it couldn't. */
  let failure: string | undefined

  $: hasNickname = $page.data.user?.name !== undefined

  let isMounted: boolean = false
  onMount(() => {
    isMounted = true
  })

  // Starts as soon as the player has a name, once per visit: the page's data changes again when
  // the game is joined
  let hasStarted: boolean = false
  $: if (isMounted && hasNickname && !hasStarted) {
    hasStarted = true
    playAgain()
  }

  async function playAgain() {
    failure = undefined
    const finishedCode: string | undefined = $page.data.gameCode
    if (finishedCode === undefined) {
      goHome()
      return
    }
    const response: GameplayApiResponse = await ApiClient.playAgain(finishedCode)
    if (response.error !== undefined) {
      if (response.error.code === "EMAIL_REQUIRED") {
        // The app has an old copy of the account. With the new one, the layout asks for the email.
        await refreshAccount().catch(console.error)
      }
      failure = response.error.message
    } else if (timers.isAlive()) {
      // From there the layout follows the next game's status
      await goto("/waitingRoom", { replaceState: true })
    }
  }

  function goHome() {
    goto("/", { replaceState: true })
  }
</script>

{#if usesNewLook()}
  {#if failure !== undefined}
    <Notice
      drawing="couldnt-join"
      main="Try again"
      on:main={playAgain}
      on:other={goHome}
      other="Home"
      text={failure}
      title="Couldn't join the next game:"
    />
  {:else if hasStarted}
    <Waiting text="Joining the next game..." />
  {/if}
  <!-- OLD LOOK -->
{:else}
  <div
    class="w-full h-full flex flex-col justify-center items-center gap-5 px-6 text-center text-lg md:text-xl"
  >
    {#if failure !== undefined}
      <span role="alert">Couldn't join the next game: {failure}</span>
      <div class="flex gap-4">
        <PlayfulButton on:click={goHome} size="small">Home</PlayfulButton>
        <PlayfulButton on:click={playAgain} size="small">Try again</PlayfulButton>
      </div>
    {:else if hasStarted}
      <PlayfulSpinner color="#fff" />

      <ElevatedText class="text-xl md:text-2xl" weight="extrabold">
        Joining the next game...
      </ElevatedText>
    {/if}
  </div>
  <!-- END OF OLD LOOK -->
{/if}
