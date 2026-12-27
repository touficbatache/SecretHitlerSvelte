<script lang="ts">
  import { afterNavigate, beforeNavigate } from "$app/navigation"
  import { page } from "$app/stores"
  import HomePage from "$lib/components/HomePage.svelte"
  import { usesNewLook } from "$lib/new_look"

  /**
   * The home page, at / and in the new look behind the sign-in window (/login) and My account too. It
   * is the same one: it doesn't start again when they open or close. In today's look, they are pages.
   */
  const isNewLook: boolean = usesNewLook()

  const isWindow: (routeId: string | null | undefined) => boolean = (routeId) =>
    routeId === "/(home)/login" || routeId === "/(home)/account"

  $: isBehind = isWindow($page.route.id)

  // Once the window is closed, the keyboard goes back to the button that opened it. Going to
  // another address takes the focus off it, so it's remembered here.
  let opener: Element | null = null
  beforeNavigate(({ from }) => {
    if (from?.route.id === "/(home)") opener = document.activeElement
  })
  afterNavigate(({ from, to }) => {
    if (!isWindow(from?.route.id) || to?.route.id !== "/(home)") return
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
  })
</script>

{#if isNewLook || !isBehind}
  <div aria-hidden={isBehind ? "true" : undefined} class="contents" inert={isBehind}>
    <HomePage />
  </div>
{/if}

<slot />
