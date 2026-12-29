<script lang="ts">
  import Icon, { type IconifyIcon } from "@iconify/svelte"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { DARK_BUTTON, ORANGE_BUTTON, type PlayfulButtonColors } from "$lib/buttons"
  import { isInNewAccountScreen } from "$lib/design/account_look"
  import AccountButton from "$lib/design/AccountButton.svelte"

  export let btn: HTMLButtonElement | undefined = undefined
  export let colors: PlayfulButtonColors | undefined = undefined
  export let enabled: boolean = true
  export let extraClasses: string | undefined = undefined
  export let icon: IconifyIcon | string | undefined = undefined
  export let size: "extra-small" | "small" | "normal" = "normal"

  const isNewLook: boolean = isInNewAccountScreen()
  const defaultColors: Required<PlayfulButtonColors> = ORANGE_BUTTON
  const dispatch: EventDispatcher<{ click: null }> = createEventDispatcher<{ click: null }>()
</script>

{#if isNewLook}
  <AccountButton
    bind:btn
    {enabled}
    isDark={colors?.background === DARK_BUTTON.background}
    isGoogle={icon === "fa:google"}
    on:click={() => dispatch("click")}
    on:mousedown
    on:mouseup
    on:touchend
    on:touchstart
    {...$$restProps}
  >
    <slot />
  </AccountButton>
  <!-- OLD LOOK -->
{:else}
  <button
    bind:this={btn}
    class="inline-block z-10 rounded-md py-4 px-8 antialiased text-on-button-500 transition-all duration-200 ease-material-standard enabled:hover:translate-y-0.5 enabled:active:translate-y-[0.3125rem] {extraClasses ??
      ''}"
    class:opacity-60={!enabled}
    class:text-opacity-60={!enabled}
    class:cursor-default={!enabled}
    class:extra-small={size === "extra-small"}
    class:small={size === "small"}
    disabled={!enabled}
    on:click={() => {
      if (enabled) {
        dispatch("click")
      }
    }}
    on:mousedown
    on:touchstart
    on:mouseup
    on:touchend
    {...$$restProps}
    style="--btn-bg-primary: {colors?.background ??
      defaultColors.background}; --btn-bg-secondary: {colors?.backgroundLight ??
      defaultColors.backgroundLight}; --btn-bg-raised: {colors?.backgroundRaised ??
      defaultColors.backgroundRaised}; --btn-reflection: {colors?.reflection ??
      defaultColors.reflection}; --btn-text: {colors?.text ?? defaultColors.text};"
  >
    <div class="overlay transition-all duration-200 ease-material-standard" />
    <div class="overlay" />

    <span
      class="w-full flex justify-center gap-2 text-nowrap absolute -z-[1] left-1/2 top-[calc(50%+0.5px)] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
      style="-webkit-text-stroke: black 3.2px;"
    >
      {#if icon !== undefined}
        <Icon
          class="{size === 'normal' ? 'text-xl' : 'text-base'} overflow-visible text-black my-auto"
          {icon}
          style="stroke: black; stroke-width: 16%; stroke-linecap: round; --icon-outline: 3.2px;"
        />
      {/if}

      <slot />
    </span>

    <span class="flex justify-center gap-2 text-nowrap">
      {#if icon !== undefined}
        <Icon class="{size === 'normal' ? 'text-xl' : 'text-base'} my-auto" {icon} />
      {/if}

      <slot />
    </span>
  </button>
  <!-- END OF OLD LOOK -->
{/if}

<style lang="postcss">
  button {
    font-size: 24px;
    font-weight: 900;
    color: var(--btn-text);
    letter-spacing: 1px;
    position: relative;
    background: var(--btn-bg-primary);
    box-shadow: 0 5px var(--btn-bg-raised), 0 0 0 1px #241f12, 0px 5px 0px 1px #241f12;
  }
  button:hover:enabled {
    box-shadow: 0 3px var(--btn-bg-raised), 0 0 0 1px #241f12, 0 3px 0 1px #241f12;
  }
  button:active:enabled {
    box-shadow: 0 0 var(--btn-bg-raised), 0 0 0 1px #241f12, 0 0 0 1px #241f12;
  }
  .small {
    @apply text-xl;
    padding: 7px 21px;
  }
  .extra-small {
    @apply text-base;
    padding: 3px 14px;
  }
  button .overlay {
    width: calc(100% - 12px);
    height: calc(100% - 8px);
    position: absolute;
    background: var(--btn-bg-secondary);
    box-shadow: 0px 1px 1px 1px rgba(0, 0, 0, 0.06);
    border-radius: 4px;
    top: 0px;
    left: 0;
    margin: 4px 6px;
    z-index: -1;
  }
  button .overlay + .overlay {
    width: 4px;
    height: 6px;
    background: var(--btn-reflection);
    border-radius: 100%;
    right: 1px;
    top: -0.5px;
    left: auto;
    transform: rotate(-55deg);
    filter: blur(0.2px);
    box-shadow: none;
  }
</style>
