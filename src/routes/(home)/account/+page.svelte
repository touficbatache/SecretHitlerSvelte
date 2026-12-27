<script lang="ts">
  import type { PageData } from "./$types"

  import { goto } from "$app/navigation"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import MyAccount from "$lib/components/MyAccount.svelte"
  import { usesNewLook } from "$lib/new_look"

  export let data: PageData

  function close() {
    // Going back from the home page doesn't open this again
    goto("/", { replaceState: true })
  }
</script>

{#if data.user !== undefined}
  {#if usesNewLook()}
    {#await import("$lib/design/screens/SignInWindow.svelte") then { default: SignInWindow }}
      <SignInWindow label="My account" on:close={close}>
        <!-- Another account, such as the one kept instead of this one, starts from the first step -->
        {#key data.user.uid}
          <MyAccount user={data.user} />
        {/key}
      </SignInWindow>
    {:catch}
      <LoadFailed />
    {/await}
  {:else}
    {#key data.user.uid}
      <MyAccount hasBack on:back={close} user={data.user} />
    {/key}
  {/if}
{/if}
