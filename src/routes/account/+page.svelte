<script lang="ts">
  import type { PageData } from "./$types"

  import MyAccount from "$lib/components/MyAccount.svelte"

  export let data: PageData
</script>

{#if data.user !== undefined}
  <!-- Another account, such as the one kept instead of this one, starts from the first step -->
  {#key data.user.uid}
    <MyAccount user={data.user} />
  {/key}
{/if}
