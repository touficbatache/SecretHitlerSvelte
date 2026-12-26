<script lang="ts">
  import { afterNavigate, beforeNavigate } from "$app/navigation"
  import { page } from "$app/stores"
  import HomePage from "$lib/components/HomePage.svelte"
  import { usesNewLook } from "$lib/new_look"

  /**
   * The home page, at / and in the new look behind the sign-in window too, at /login. It is the same
   * one: it doesn't start again when that window opens or closes. Today's look has a login page.
   */
  const isNewLook: boolean = usesNewLook()

  $: isSigningIn = $page.route.id === "/(home)/login"

  // Once the sign-in window is closed, the keyboard goes back to the button that opened it. Going to
  // another address takes the focus off it, so it's remembered here.
  let opener: Element | null = null
  beforeNavigate(({ from }) => {
    if (from?.route.id === "/(home)") opener = document.activeElement
  })
  afterNavigate(({ from, to }) => {
    if (from?.route.id !== "/(home)/login" || to?.route.id !== "/(home)") return
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
  })
</script>

{#if isNewLook || !isSigningIn}
  <div aria-hidden={isSigningIn ? "true" : undefined} class="contents" inert={isSigningIn}>
    <HomePage />
  </div>
{/if}

<slot />
