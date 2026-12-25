<script lang="ts">
  import { page } from "$app/stores"
  import { DARK_BUTTON } from "$lib/buttons"
  import About from "$lib/components/About.svelte"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import EmailSignIn from "$lib/components/EmailSignIn.svelte"
  import InstallHint from "$lib/components/InstallHint.svelte"
  import PhoneSignIn from "$lib/components/PhoneSignIn.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import TextButton from "$lib/components/TextButton.svelte"
  import { takeSignOutReason } from "$lib/sign_out_reason"

  const signOutReason: string = takeSignOutReason()

  // All on the same address, which can hold the join link to go on to
  let method: "none" | "email" | "phone" = "none"
  let isAboutOpen: boolean = false
</script>

{#if method === "email"}
  <EmailSignIn on:back={() => (method = "none")} />
{:else if method === "phone"}
  <PhoneSignIn>
    <PlayfulButton
      colors={DARK_BUTTON}
      extraClasses="w-full"
      on:click={() => (method = "none")}
      type="button"
    >
      Back
    </PlayfulButton>
  </PhoneSignIn>
{:else}
  <!-- Here too, because the installed app has a sign-in of its own: installing it later takes a
    second one. But not to someone who opened a join link: the installed app would open without
    their game. Nor over a text that explains something. -->
  {#if !$page.url.searchParams.has("next") && signOutReason === ""}
    <InstallHint />
  {/if}

  <AccountScreen logoOnPhones={signOutReason === ""} title="Sign in">
    {#if signOutReason !== ""}
      <p class="text-center" role="status">{signOutReason}</p>
    {/if}

    <svelte:fragment slot="buttons">
      <PlayfulButton
        extraClasses="w-full"
        on:click={() => (method = "email")}
        size="small"
        type="button"
      >
        Continue with email
      </PlayfulButton>
      <!-- An account can't be created with an email yet: everyone starts with their phone -->
      <p class="text-center">New here, or no email on your account yet?</p>
      <PlayfulButton
        extraClasses="w-full"
        on:click={() => (method = "phone")}
        size="small"
        type="button"
      >
        Use my phone number
      </PlayfulButton>
      <TextButton on:click={() => (isAboutOpen = true)}>About this game</TextButton>
    </svelte:fragment>
  </AccountScreen>

  <About bind:open={isAboutOpen} />
{/if}
