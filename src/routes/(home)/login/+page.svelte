<script lang="ts">
  import { goto } from "$app/navigation"
  import { page } from "$app/stores"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import SignIn from "$lib/components/SignIn.svelte"
  import { pathAfterLogin } from "$lib/join_link"
  import { usesNewLook } from "$lib/new_look"

  // The address says what the player wanted to do, so that it's still known after Google's own page
  $: next = pathAfterLogin($page.url.searchParams.get("next"))
  $: title = titleFor(next)

  function titleFor(path: string): string {
    if (path === "/") return "Sign in"
    return path === "/createGame" ? "Sign in to create a game" : "Sign in to join a game"
  }

  function close() {
    // Going back from the home page doesn't open this again
    goto("/", { replaceState: true })
  }
</script>

{#if usesNewLook()}
  {#await import("$lib/design/screens/SignInWindow.svelte") then { default: SignInWindow }}
    <SignInWindow label={title} on:close={close}><SignIn {title} /></SignInWindow>
  {:catch}
    <LoadFailed />
  {/await}
  <!-- OLD LOOK -->
{:else}
  <SignIn hasBack on:back={close} {title} />
  <!-- END OF OLD LOOK -->
{/if}
