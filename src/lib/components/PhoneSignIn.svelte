<script lang="ts">
  import {
    type Auth,
    type ConfirmationResult,
    getAuth,
    reauthenticateWithPhoneNumber,
    RecaptchaVerifier,
    signInWithPhoneNumber,
    type User as FirebaseUser,
  } from "firebase/auth"
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import { page } from "$app/stores"
  import { signInErrorText } from "$lib/auth_errors"
  import AccountScreen from "$lib/components/AccountScreen.svelte"
  import PinInput from "$lib/components/PinInput.svelte"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"
  import PlayfulTextField from "$lib/components/PlayfulTextField.svelte"
  import PrivateText from "$lib/components/PrivateText.svelte"
  import { app } from "$lib/firebase"
  import { HIDDEN_TEXT } from "$lib/private_text"
  import { createTimers, type Timers } from "$lib/timers"

  /**
   * Confirms that it's still the signed-in player, with a code sent to their own number, instead of
   * signing someone in. Firebase asks for it before it changes an account. The screen then says
   * so with a "confirmed" event.
   */
  export let confirming: boolean = false

  const dispatch: EventDispatcher<{ confirmed: null }> = createEventDispatcher<{
    confirmed: null
  }>()

  const timers: Timers = createTimers()
  const auth: Auth = getAuth(app)
  const userToConfirm: FirebaseUser | null = confirming ? auth.currentUser : null

  let error: string = ""

  let isSendingOTP: boolean = false
  let isOTPSent: boolean = false
  let isSigningIn: boolean = false

  let phoneNumber: string = userToConfirm?.phoneNumber ?? ""
  let otp: string = ""

  // Invisible, see https://firebase.google.com/docs/auth/web/phone-auth
  let recaptchaVerifier: RecaptchaVerifier
  let confirmationResult: ConfirmationResult

  $: isButtonEnabled =
    !isSendingOTP &&
    !isSigningIn &&
    (!isOTPSent ? phoneNumber.trim().length > 0 : otp.trim().length === 6)

  // Never while signing in: the setting is in the account
  $: isStreaming = $page.data.streamerModeEnabled === true

  $: firstTitle = confirming ? "Confirm it's you" : "Sign in"

  onMount(() => {
    // Not on the button: a reCAPTCHA starts with every click on its button, so "Sign in" would start
    // another one, that nothing waits for and that stays on the screen once the player is signed in
    const container: HTMLElement = document.body.appendChild(document.createElement("div"))
    recaptchaVerifier = new RecaptchaVerifier(auth, container, { size: "invisible" })
    return () => {
      recaptchaVerifier.clear()
      container.remove()
    }
  })

  async function sendOTP() {
    if (phoneNumber.length === 0) {
      error = "Please enter a phone number"
      return
    }

    if (!/^\+[0-9]+$/.test(phoneNumber)) {
      error = "You must specify the country code (+xx)"
      return
    }

    error = ""
    isSendingOTP = true
    try {
      // Sends the SMS. The player then types its code, for confirmationResult.confirm(code).
      confirmationResult =
        userToConfirm !== null
          ? await reauthenticateWithPhoneNumber(userToConfirm, phoneNumber, recaptchaVerifier)
          : await signInWithPhoneNumber(auth, phoneNumber, recaptchaVerifier)
      isOTPSent = true
    } catch (e) {
      error = signInErrorText(e)
      console.error(e)
    }
    isSendingOTP = false
  }

  async function confirmOTP() {
    error = ""
    isSigningIn = true
    try {
      // The auth change listener does the rest of a sign-in (see firebase.ts)
      await confirmationResult.confirm(otp)
      // Not if the player went back meanwhile: they changed their mind
      if (confirming && timers.isAlive()) dispatch("confirmed")
    } catch (e) {
      // Often a wrong code
      error = signInErrorText(e)
      console.error(e)
      isSigningIn = false
    }
  }
</script>

<AccountScreen
  {error}
  hasBack
  on:back
  title={!isOTPSent ? firstTitle : `Enter OTP for ${isStreaming ? HIDDEN_TEXT : phoneNumber}`}
>
  {#if isOTPSent}
    <PinInput
      inactiveClass="bg-button-500 text-white text-opacity-80"
      activeClass="bg-white bg-opacity-70 text-white text-opacity-80 border-2 border-white border-opacity-70"
      bind:pin={otp}
    />
  {:else if confirming}
    <p class="text-center">We'll text a code to <PrivateText text={phoneNumber} />.</p>
  {:else}
    <PlayfulTextField
      bind:value={phoneNumber}
      label="Phone number"
      on:input={() => (error = "")}
      placeholder="+1 23 456 789"
      type="tel"
      validator={(value) => value.trim().replaceAll(/[^+\d]|(?!^)\+/g, "")}
    />
  {/if}

  <svelte:fragment slot="buttons">
    <PlayfulButton
      extraClasses="w-full"
      enabled={isButtonEnabled}
      on:click={() => {
        if (!isOTPSent) {
          sendOTP()
        } else {
          confirmOTP()
        }
      }}
      type="submit"
    >
      {#if !isOTPSent && !isSendingOTP}
        Send OTP
      {:else if isSendingOTP}
        Sending OTP...
      {:else if confirming}
        {isSigningIn ? "Confirming..." : "Confirm"}
      {:else if !isSigningIn}
        Sign in
      {:else}
        Signing in...
      {/if}
    </PlayfulButton>

    <!-- What else the player can do -->
    <slot />
  </svelte:fragment>
</AccountScreen>
