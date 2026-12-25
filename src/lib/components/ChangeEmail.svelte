<script lang="ts">
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { isSameEmail } from "$lib/account"
  import type { GameInfo } from "$lib/api_client"
  import { authErrorCode, signInErrorText } from "$lib/auth_errors"
  import { DARK_BUTTON } from "$lib/buttons"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import GameWarning from "$lib/components/GameWarning.svelte"
  import PhoneSignIn from "$lib/components/PhoneSignIn.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import { sendEmailChangeLink } from "$lib/firebase"
  import { createGameCheck, type GameCheck } from "$lib/game_check"
  import type { User } from "$lib/user"

  // The account keeps its email until the player opens the link sent to the new one, so a typo
  // can't lock them out.

  export let user: User

  const dispatch: EventDispatcher<{ back: null; sent: string }> = createEventDispatcher<{
    back: null
    sent: string
  }>()

  let step: "newEmail" | "inGame" | "confirm" | "sent" = "newEmail"
  let error: string = ""
  let isBusy: boolean = false

  let typedEmail: string = ""
  $: newEmail = typedEmail.trim()

  const gameCheck: GameCheck = createGameCheck()
  let currentGame: GameInfo | undefined

  function submit() {
    if (!/^\S+@\S+\.\S+$/.test(newEmail)) {
      error = "Enter a valid email."
    } else if (isSameEmail(user.email, newEmail)) {
      error = "That's already your email."
    } else {
      sendLink()
    }
  }

  async function sendLink() {
    step = "newEmail"
    error = ""
    isBusy = true
    try {
      const found: Awaited<ReturnType<GameCheck["run"]>> = await gameCheck.run()
      currentGame = found.game
      if (currentGame !== undefined) {
        step = "inGame"
      } else if (found.error !== undefined) {
        error = found.error
      } else {
        await sendEmailChangeLink(newEmail)
        step = "sent"
        dispatch("sent", newEmail)
      }
    } catch (e) {
      console.error(e)
      const code: string | undefined = authErrorCode(e)
      if (code === "auth/requires-recent-login" && user.phoneNumber !== "") {
        step = "confirm"
      } else {
        error =
          code === "auth/email-already-in-use"
            ? "This email already has an account. Use another one."
            : signInErrorText(e)
      }
    }
    isBusy = false
  }
</script>

{#if step === "inGame" && currentGame !== undefined}
  <GameWarning
    game={currentGame}
    on:skip={() => {
      gameCheck.skip()
      sendLink()
    }}
  />
{:else if step === "confirm"}
  <PhoneSignIn confirming={true} on:confirmed={sendLink}>
    <PlayfulButton
      colors={DARK_BUTTON}
      extraClasses="w-full"
      on:click={() => (step = "newEmail")}
      type="button"
    >
      Back
    </PlayfulButton>
  </PhoneSignIn>
{:else}
  <AccountScreen {error} title="Change email">
    {#if step === "sent"}
      <div class="flex flex-col gap-3 text-center" role="status">
        <p class="[overflow-wrap:anywhere]">
          We sent a link to <b>{newEmail}</b>. {user.email} stays until you open it.
        </p>
        <p>Don't open it during a game: you may have to sign in again, with the new email.</p>
        <p>No email? Check your spam folder. The address may also belong to another account.</p>
      </div>
    {:else}
      <PlayfulTextField
        autocomplete="email"
        bind:value={typedEmail}
        disabled={isBusy}
        label="New email"
        on:input={() => (error = "")}
        type="email"
      />
    {/if}

    <svelte:fragment slot="buttons">
      {#if step !== "sent"}
        <PlayfulButton
          enabled={newEmail.length > 0 && !isBusy}
          extraClasses="w-full"
          on:click={submit}
          type="submit"
        >
          {isBusy ? "Sending..." : "Send the link"}
        </PlayfulButton>
      {/if}
      <PlayfulButton
        colors={DARK_BUTTON}
        extraClasses="w-full"
        on:click={() => dispatch("back")}
        type="button"
      >
        Back
      </PlayfulButton>
    </svelte:fragment>
  </AccountScreen>
{/if}
