<script lang="ts">
  import { v4 as uuidV4 } from "uuid"

  import { isInNewAccountScreen } from "$lib/design/account_look"

  /** What a password manager may fill in: "email", "current-password" or "new-password". */
  export let autocomplete: string | undefined = undefined
  export let disabled: boolean = false
  export let error: boolean = false
  export let label: string
  export let placeholder: string | undefined = undefined
  export let type: string
  export let value: string
  export let validator: ((value: string) => string) | undefined = undefined

  const isNewLook: boolean = isInNewAccountScreen()
  let uuid: string = uuidV4()

  $: if (value && validator !== undefined) {
    value = validator(value)
  }
</script>

{#if isNewLook}
  <div class="labelled">
    <label class="ts" for="shtf-{uuid}">{label}</label>
    <div class="field" class:off={disabled} class:wrong={error}>
      <input
        id="shtf-{uuid}"
        bind:value
        autocapitalize="none"
        {autocomplete}
        dir="auto"
        {disabled}
        on:compositionend
        on:input
        {placeholder}
        {...{ type }}
      />
    </div>
  </div>
  <!-- OLD LOOK -->
{:else}
  <div class="w-full flex flex-col gap-0.5">
    <label for="shtf-{uuid}" class="px-4 [overflow-wrap:anywhere]">{label}</label>
    <input
      id="shtf-{uuid}"
      bind:value
      class="z-20 w-full bg-[#5b5b5b] focus:bg-[#2c2c2c] disabled:bg-[#434343] border-2 border-opacity-50 focus:border-opacity-70 disabled:border-opacity-30 rounded-md text-2xl font-bold text-white text-opacity-70 focus:text-opacity-90 disabled:text-opacity-50 px-4 py-2 outline-none transition-all duration-200 ease-material-deceleration"
      class:border-white={!error}
      class:border-red-500={error}
      autocapitalize="none"
      {autocomplete}
      dir="auto"
      {disabled}
      on:compositionend
      on:input
      {placeholder}
      {...{ type }}
    />
  </div>
  <!-- END OF OLD LOOK -->
{/if}

<style>
  .labelled > label {
    display: block;
    margin: 0 4px 5px;
    line-height: 20px;
    overflow-wrap: anywhere;
  }
  .labelled > .field {
    height: 54px;
  }
</style>
