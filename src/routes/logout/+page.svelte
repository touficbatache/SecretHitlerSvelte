<script lang="ts">
  import { onMount } from "svelte"

  import { goto, invalidateAll } from "$app/navigation"
  import ElevatedText from "$lib/components/ElevatedText.svelte"
  import PlayfulSpinner from "$lib/components/PlayfulSpinner.svelte"
  import { signOut } from "$lib/firebase"
  import { usesNewLook } from "$lib/new_look"

  // The Firebase client only exists in the browser, so this can't run while rendering on the server
  onMount(async () => {
    await signOut()
    // The app's data must know nobody is signed in before the login page opens: that page sends
    // a signed-in player back home
    await invalidateAll()
    await goto("/login", { replaceState: true })
  })
</script>

{#if usesNewLook()}
  {#await import("$lib/design/screens/SigningOut.svelte") then { default: SigningOut }}
    <SigningOut />
  {/await}
  <!-- OLD LOOK -->
{:else}
  <div class="w-full h-full flex flex-col justify-center items-center gap-5 px-6">
    <PlayfulSpinner color="#fff" />

    <ElevatedText class="text-xl md:text-2xl" weight="extrabold">Signing out...</ElevatedText>
  </div>
  <!-- END OF OLD LOOK -->
{/if}
