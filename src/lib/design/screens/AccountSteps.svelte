<script lang="ts">
  /**
   * My account in the new look. The other steps (change email, reset password...) are in the slot:
   * components/MyAccount.svelte has them, and does what the buttons say. On a computer, one window over
   * the home page goes from one step to the other. On a phone, My account is a page, and each step a
   * window over it.
   */
  import "$lib/design/new_look.css"
  import { type ComponentProps, createEventDispatcher, type EventDispatcher } from "svelte"

  import AccountWindow from "$lib/design/AccountWindow.svelte"
  import { isDesktop } from "$lib/design/desktop"
  import EditNickname from "$lib/design/screens/EditNickname.svelte"
  import SignInWindow from "$lib/design/screens/SignInWindow.svelte"

  /** Whether it shows My account itself, and not one of the steps in the slot. */
  export let isFirst: boolean
  export let account: Omit<ComponentProps<AccountWindow>, "isPage" | "takesFocus">
  /** Saves the nickname, and resolves to why it couldn't, or to "". */
  export let saveName: (nickname: string) => Promise<string>

  type Action = "history" | "addGoogle" | "changeEmail" | "resetPassword"
  const dispatch: EventDispatcher<{ choose: Action; close: null; back: null }> =
    createEventDispatcher<{ choose: Action; close: null; back: null }>()

  let isEditing: boolean = false

  function choose({ detail }: CustomEvent<Action | "editName" | "close">) {
    if (detail === "editName") isEditing = true
    else if (detail === "close") dispatch("close")
    else dispatch("choose", detail)
  }
</script>

{#if !$isDesktop}
  <div class="new-look page" inert={!isFirst || isEditing}>
    <AccountWindow
      {...account}
      error={isFirst ? account.error : ""}
      isPage
      on:choose={choose}
      takesFocus
    />
  </div>
{/if}
<!-- The same window in both layouts: a tablet that is turned must not start the step again -->
{#if $isDesktop || !isFirst}
  <SignInWindow
    isCovered={isEditing}
    label="My account"
    on:close={() => dispatch($isDesktop ? "close" : "back")}
  >
    {#if isFirst}
      <AccountWindow {...account} on:choose={choose} takesFocus />
    {:else}
      <slot />
    {/if}
  </SignInWindow>
{/if}
{#if isEditing}
  <EditNickname name={account.name} on:close={() => (isEditing = false)} save={saveName} />
{/if}

<style>
  .page {
    position: fixed;
    inset: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
    background: var(--page);
  }
</style>
