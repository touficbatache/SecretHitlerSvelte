<script lang="ts">
  /** In place of a game that can't be shown: why, and the way home. */
  import { goto } from "$app/navigation"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import Notice from "$lib/design/screens/Notice.svelte"
  import { usesNewLook } from "$lib/new_look"

  export let title: string
</script>

{#if usesNewLook()}
  <Notice drawing="nothing-here" main="Home" on:main={() => goto("/")} {title} />
  <!-- OLD LOOK -->
{:else}
  <div
    class="w-full h-full flex flex-col justify-center items-center gap-5 px-6 text-center text-lg md:text-xl"
  >
    <span role="alert">{title}</span>
    <PlayfulButton on:click={() => goto("/")} size="small">Home</PlayfulButton>
  </div>
  <!-- END OF OLD LOOK -->
{/if}
