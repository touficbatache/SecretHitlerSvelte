<script lang="ts">
  /**
   * The screens of the new look with made-up players, to try them without an account or a game:
   * /design/home shows screens/previews/home.svelte.
   */
  import type { ComponentType } from "svelte"

  import { page } from "$app/stores"

  const PREVIEWS: Record<string, () => Promise<unknown>> = import.meta.glob(
    "$lib/design/screens/previews/*.svelte",
  )

  const nameOf: (path: string) => string = (path) =>
    path.split("/").at(-1)?.replace(".svelte", "") ?? ""

  $: load = Object.entries(PREVIEWS).find(([path]) => nameOf(path) === $page.params.screen)?.[1] as
    | (() => Promise<{ default: ComponentType }>)
    | undefined
</script>

<svelte:head>
  <title>New look: {$page.params.screen}</title>
  <meta content="noindex" name="robots" />
</svelte:head>

{#if load !== undefined}
  {#await load() then { default: Preview }}
    <Preview />
  {/await}
{:else}
  <p>
    Previews:
    {#each Object.keys(PREVIEWS).map(nameOf) as name}
      <a class="underline" href="/design/{name}">{name}</a>{" "}
    {/each}
  </p>
{/if}
