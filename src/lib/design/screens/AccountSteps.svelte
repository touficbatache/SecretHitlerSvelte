<script lang="ts">
  /**
   * Account settings in the new look. The other steps (change email, reset password...) are in the slot:
   * components/MyAccount.svelte has them, and does what the buttons say. On a computer, one window over
   * the home page goes from one step to the other. On a phone, Account settings is a page, and each
   * step a window over it.
   */
  import { type ComponentProps, createEventDispatcher, type EventDispatcher } from "svelte"

  import AccountWindow from "$lib/design/AccountWindow.svelte"
  import { isDesktop } from "$lib/design/desktop"
  import FullPage from "$lib/design/screens/FullPage.svelte"
  import SignInWindow from "$lib/design/screens/SignInWindow.svelte"

  /** Whether it shows the settings themselves, and not one of the steps in the slot. */
  export let isFirst: boolean
  export let account: Omit<ComponentProps<AccountWindow>, "isPage" | "takesFocus">

  type Action = "addGoogle" | "changeEmail" | "resetPassword"
  const dispatch: EventDispatcher<{ choose: Action; close: null; back: null }> =
    createEventDispatcher<{ choose: Action; close: null; back: null }>()

  function choose({ detail }: CustomEvent<Action | "close">) {
    if (detail === "close") dispatch("close")
    else dispatch("choose", detail)
  }
</script>

{#if !$isDesktop}
  <div inert={!isFirst}>
    <FullPage>
      <AccountWindow
        {...account}
        error={isFirst ? account.error : ""}
        isPage
        on:choose={choose}
        takesFocus
      />
    </FullPage>
  </div>
{/if}
<!-- The same window in both layouts: a tablet that is turned must not start the step again -->
{#if $isDesktop || !isFirst}
  <SignInWindow label="Account settings" on:close={() => dispatch($isDesktop ? "close" : "back")}>
    {#if isFirst}
      <AccountWindow {...account} on:choose={choose} takesFocus />
    {:else}
      <slot />
    {/if}
  </SignInWindow>
{/if}
