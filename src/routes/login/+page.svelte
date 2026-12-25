<script lang="ts">
  import { page } from "$app/stores"
  import About from "$lib/components/About.svelte"
  import InstallHint from "$lib/components/InstallHint.svelte"
  import PhoneSignIn from "$lib/components/PhoneSignIn.svelte"

  let isAboutOpen: boolean = false
</script>

<!-- Here too, because the installed app has a sign-in of its own: installing it later takes a second
  SMS. But not to someone who opened a join link: the installed app would open without their game. -->
{#if !$page.url.searchParams.has("next")}
  <InstallHint />
{/if}

<PhoneSignIn logoOnPhones={true}>
  <button class="self-center p-2 underline" on:click={() => (isAboutOpen = true)} type="button">
    About this game
  </button>
</PhoneSignIn>

<About bind:open={isAboutOpen} />
