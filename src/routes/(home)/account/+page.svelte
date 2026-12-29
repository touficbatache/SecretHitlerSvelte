<script lang="ts">
  import type { PageData } from "./$types"

  import { goto } from "$app/navigation"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import MyAccount from "$lib/components/MyAccount.svelte"
  import { isDesktop } from "$lib/design/desktop"
  import { usesNewLook } from "$lib/new_look"

  export let data: PageData

  function close() {
    // Going back from the home page doesn't open this again
    goto("/", { replaceState: true })
  }
</script>

{#if data.user !== undefined}
  {#if usesNewLook()}
    {#await import("$lib/design/screens/AccountSteps.svelte")}
      {#if !$isDesktop}<div data-loading />{/if}
    {:then { default: AccountSteps }}
      <!-- Another account, such as the one kept instead of this one, starts from the first step -->
      {#key data.user.uid}
        <MyAccount look={AccountSteps} on:back={close} user={data.user} />
      {/key}
    {:catch}
      <LoadFailed />
    {/await}
    <!-- OLD LOOK -->
  {:else}
    {#key data.user.uid}
      <MyAccount hasBack on:back={close} user={data.user} />
    {/key}
    <!-- END OF OLD LOOK -->
  {/if}
{/if}
