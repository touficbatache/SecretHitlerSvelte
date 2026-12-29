<script lang="ts">
  import { afterNavigate, beforeNavigate } from "$app/navigation"
  import { page } from "$app/stores"
  import HomePage from "$lib/components/HomePage.svelte"
  import { isDesktop } from "$lib/design/desktop"
  import { usesNewLook } from "$lib/new_look"

  /**
   * The home page, at / and in the new look behind the sign-in window (/login), My profile and Account settings
   * too. It is the same one: it doesn't start again when they open or close. In today's look, they are
   * pages, and My profile doesn't exist.
   */
  const isNewLook: boolean = usesNewLook()

  const WINDOWS: string[] = ["/(home)/login", "/(home)/account", "/(home)/profile"]
  const isWindow: (routeId: string | null | undefined) => boolean = (routeId) =>
    routeId != null && WINDOWS.includes(routeId)

  $: isBehind = isWindow($page.route.id)
  /** On a phone, the others are pages: nothing of this one is seen while they come. */
  $: isHidden = isBehind && !$isDesktop && $page.route.id !== "/(home)/login"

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
  <div
    aria-hidden={isBehind ? "true" : undefined}
    class="contents"
    class:invisible={isHidden}
    inert={isBehind}
  >
    <HomePage />
  </div>
{/if}

<slot />
