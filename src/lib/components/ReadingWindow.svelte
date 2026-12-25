<script lang="ts">
  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import SimpleIconButton from "$lib/components/SimpleIconButton.svelte"
  import { usesNewLook } from "$lib/new_look"

  export let open: boolean = false
  export let title: string

  const isNewLook: boolean = usesNewLook()
</script>

{#if isNewLook}
  {#if open}
    {#await import("$lib/design/screens/Reading.svelte") then { default: Reading }}
      <Reading on:close={() => (open = false)} {title}><slot /></Reading>
    {/await}
  {/if}
{:else}
  <!-- A window with more text than fits on a phone: the text scrolls, the title and the button that
  closes the window stay in place -->
  <FloatingWindow bind:open classes="w-full max-w-2xl max-h-full flex flex-col p-4">
    <div class="min-h-0 flex flex-col bg-[#141414] shadow-frame rounded-lg">
      <div class="flex justify-between items-center gap-4 pl-6 pr-3 py-3">
        <h2 class="text-xl md:text-2xl">{title}</h2>
        <SimpleIconButton aria-label="Close" icon="fa:times" on:click={() => (open = false)} />
      </div>
      <div class="min-h-0 overflow-y-auto flex flex-col gap-6 px-6 pt-1 pb-6">
        <slot />
      </div>
    </div>
  </FloatingWindow>
{/if}
