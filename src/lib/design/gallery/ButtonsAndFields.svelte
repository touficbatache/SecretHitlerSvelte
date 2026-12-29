<script lang="ts">
  import { onDestroy } from "svelte"

  import CodeField from "$lib/design/CodeField.svelte"
  import Group from "$lib/design/gallery/Group.svelte"
  import Tile from "$lib/design/gallery/Tile.svelte"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import MenuRow from "$lib/design/MenuRow.svelte"
  import ReactButton from "$lib/design/ReactButton.svelte"
  import Switch from "$lib/design/Switch.svelte"
  import TextField from "$lib/design/TextField.svelte"
  import { createHold, type Hold } from "$lib/hold"

  let isStreamer: boolean = false
  let isPublic: boolean = true

  // Saving takes a second here, to see it
  let nickname: string = "olivier"
  let savedNickname: string = "oli"
  let isSaving: boolean = false
  let saving: ReturnType<typeof setTimeout> | undefined
  onDestroy(() => clearTimeout(saving))

  function saveNickname() {
    isSaving = true
    saving = setTimeout(() => {
      savedNickname = nickname
      isSaving = false
    }, 1000)
  }

  let isRevealed: boolean = false
  const reveal: Hold = createHold((held: boolean) => (isRevealed = held))
  onDestroy(() => reveal.release())
</script>

<Group name="Buttons and fields">
  <Tile id="button" isWide>
    <Variant name="large with side ornaments (Create game, Join game)">
      <div class="w340 stack">
        <button class="btn big"><span class="lines e">Create game</span></button>
        <button class="btn dark"><span class="lines e">Join game</span></button>
      </div>
    </Variant>
    <Variant name={["cream: main action", "medium"]}>
      <div class="w220"><button class="btn"><span class="e">Play again</span></button></div>
    </Variant>
    <Variant name="dark: second choice">
      <div class="w160"><button class="btn dark"><span class="e">Leave</span></button></div>
    </Variant>
    <Variant name="light green: a move in the game">
      <div class="w260 stack">
        <button class="btn mint e">Vote</button>
        <button class="btn mint e">Yes</button>
        <button class="btn mint e">Nominate</button>
        <button class="btn mint e">Investigate</button>
        <button class="btn mint e">Designate</button>
      </div>
    </Variant>
    <Variant name="red: Execute">
      <div class="w260"><button class="btn scarlet e">Execute</button></div>
    </Variant>
    <Variant name="thin and grey: nothing is chosen yet">
      <div class="w260"><button class="btn mint e" disabled>Vote</button></div>
    </Variant>
    <Variant name="with an icon">
      <div class="w300 stack">
        <button class="btn thin"><Icon name="copy" /><span class="e">Copy</span></button>
        <button class="btn thin"><Icon name="check" /><span class="e">Copied</span></button>
        <button class="btn dark thin" style="font-size: min(23px, 6vw)">
          <i aria-hidden="true" class="google-logo" /><span class="e">Continue with Google</span>
        </button>
      </div>
    </Variant>
    <Variant name="small (Join, Watch, Rejoin, Try again, Share link)">
      <div class="line">
        <button class="btn small"><span class="e">Join</span></button>
        <button class="btn small dark"><span class="e">Watch</span></button>
        <button class="btn small"><span class="e">Rejoin</span></button>
        <button class="btn small dark"><span class="e">Try again</span></button>
        <button class="btn small"><span class="e">Share link</span></button>
      </div>
    </Variant>
    {#each ["", "dark", "mint", "scarlet", "small", "small dark"] as colour}
      <div class="states">
        <Variant name="normal">
          <button class="btn {colour}"><span class="e">Save</span></button>
        </Variant>
        <Variant name="hover">
          <button class="btn {colour} hovered"><span class="e">Save</span></button>
        </Variant>
        <Variant name="pressed">
          <button class="btn {colour} down"><span class="e">Save</span></button>
        </Variant>
        <Variant name="disabled">
          <button class="btn {colour}" disabled><span class="e">Save</span></button>
        </Variant>
        <Variant name="keyboard focus">
          <button class="btn {colour} focused"><span class="e">Save</span></button>
        </Variant>
      </div>
    {/each}
    <Variant name="busy (Joining..., Starting game...)">
      <div class="line">
        <button class="btn busy w220" disabled>
          <Icon name="spinner" size={22} /><span class="e">Joining...</span>
        </button>
        <button class="btn mint busy w260" disabled>
          <Icon name="spinner" size={22} /><span class="e">Starting game...</span>
        </button>
        <button class="btn small busy" disabled>
          <Icon name="spinner" size={17} /><span class="e">Joining...</span>
        </button>
      </div>
    </Variant>
  </Tile>

  <Tile id="icon-button" isWide>
    {#each [{ colour: "dark", look: "" }, { colour: "blue", look: "blue" }, { colour: "red", look: "red" }] as { colour, look }}
      <div class="states narrow">
        <Variant name={[colour, "normal"]}>
          <button aria-label="Game info" class="stamp {look}"><Icon name="info" /></button>
        </Variant>
        <Variant name="hover">
          <button aria-label="Game info" class="stamp {look} hovered"><Icon name="info" /></button>
        </Variant>
        <Variant name="pressed">
          <button aria-label="Game info" class="stamp {look} down"><Icon name="info" /></button>
        </Variant>
        <Variant name="disabled">
          <button aria-label="Game info" class="stamp {look}" disabled><Icon name="info" /></button>
        </Variant>
        <Variant name="keyboard focus">
          <button aria-label="Game info" class="stamp {look} focused"><Icon name="info" /></button>
        </Variant>
      </div>
    {/each}
    <Variant name="normal size">
      <div class="line">
        <button aria-label="Menu" class="stamp"><Icon name="menu" size={22} /></button>
        <button aria-label="Close" class="stamp"><Icon name="close" size={22} /></button>
        <button aria-label="Back" class="stamp"><Icon name="back" size={22} /></button>
      </div>
    </Variant>
    <Variant name="small">
      <div class="line">
        <button aria-label="Refresh" class="stamp small"><Icon name="refresh" size={19} /></button>
        <button aria-label="Copy" class="stamp small"><Icon name="copy" size={19} /></button>
        <button aria-label="Close" class="stamp small"><Icon name="close" size={19} /></button>
      </div>
    </Variant>
    <Variant name="held down (reveal)">
      <div class="line">
        <span aria-hidden="true" class="down held small stamp"
          ><Icon name="hidden" size={21} /></span
        >
        <span class="try">
          <button
            aria-label="Reveal"
            class="small stamp"
            class:down={isRevealed}
            class:held={isRevealed}
            on:mousedown={reveal.press}
            on:touchstart|passive={reveal.press}
          >
            <Icon name="hidden" size={21} />
          </button>
          {isRevealed ? "443135" : "Hold this one"}
        </span>
      </div>
    </Variant>
  </Tile>

  <Tile id="menu-row" isWide>
    <Variant name={["icon and text", "normal"]}>
      <div class="w300"><MenuRow icon="settings">Account settings</MenuRow></div>
    </Variant>
    <Variant name="icon, text and switch">
      <div class="w300">
        <MenuRow bind:on={isStreamer} class="low" icon="streamer">
          Streamer mode: {isStreamer ? "on" : "off"}
        </MenuRow>
      </div>
    </Variant>
    <Variant name="text and switch without a frame (visibility)">
      <div class="w300">
        <MenuRow bind:on={isPublic} class="plain">
          Visibility: {isPublic ? "public" : "private"}
        </MenuRow>
      </div>
    </Variant>
    <Variant name="opens another window, without a frame">
      <div class="w300"><MenuRow class="plain" icon="help" opensWindow>How to play</MenuRow></div>
    </Variant>
    <Variant name="read only: Game is public or private">
      <div class="w300">
        <MenuRow icon="public" isReadOnly>Game is public</MenuRow>
        <MenuRow icon="public" isReadOnly>Game is private</MenuRow>
      </div>
    </Variant>
    <Variant name="hover">
      <div class="w300"><MenuRow class="hovered" icon="leave">Sign out</MenuRow></div>
    </Variant>
    <Variant name="pressed"
      ><div class="w300"><MenuRow class="down" icon="leave">Sign out</MenuRow></div></Variant
    >
    <Variant name="disabled">
      <div class="w300"><MenuRow disabled icon="leave">Sign out</MenuRow></div>
    </Variant>
    <Variant name="disabled">
      <div class="w300">
        <MenuRow class="low" disabled icon="streamer" on>Streamer mode: on</MenuRow>
      </div>
    </Variant>
    <Variant name="keyboard focus">
      <div class="w300"><MenuRow class="focused" icon="leave">Sign out</MenuRow></div>
    </Variant>
  </Tile>

  <Tile id="switch">
    <Variant name="off"><Switch label="Example" /></Variant>
    <Variant name="on"><Switch label="Example" on /></Variant>
    <Variant name="saving (disabled)"><Switch disabled label="Example" on /></Variant>
    <Variant name="keyboard focus"><span class="focused toggle" /></Variant>
  </Tile>

  <Tile id="react-button" isWide on="quilt">
    <Variant name="tap it: the panel with the 8 reactions">
      <div class="reacts"><ReactButton allowed="all" /></div>
    </Variant>
    <Variant name="an executed player only has 2">
      <div class="reacts"><ReactButton allowed="executed" /></div>
    </Variant>
    <Variant name="without a connection">
      <div class="reacts low"><ReactButton allowed="all" isOnline={false} /></div>
    </Variant>
  </Tile>
  <Tile id="text-field" isWide>
    <Variant name="with undo and save buttons (home)">
      <div class="w340">
        <label class="label ts" for="example-nickname">Your nickname</label>
        <TextField
          bind:value={nickname}
          disabled={isSaving}
          id="example-nickname"
          on:save={saveNickname}
          saved={savedNickname}
        />
      </div>
    </Variant>
    <Variant name="empty with hint">
      <div class="w340">
        <TextField label="Phone number" placeholder="+1 23 456 789" type="tel" />
      </div>
    </Variant>
    <Variant name="email and password, with a line of help">
      <div class="w340 stack">
        <div>
          <label class="label ts" for="example-email">Email</label>
          <TextField autocomplete="off" id="example-email" type="email" />
        </div>
        <div>
          <label class="label ts" for="example-password">Password</label>
          <TextField
            autocomplete="off"
            hint="Choose a password of at least 6 characters"
            id="example-password"
            type="password"
          />
        </div>
      </div>
    </Variant>
    <Variant name="filled">
      <div class="w340"><TextField label="Nickname" value="olivier" /></div>
    </Variant>
    <Variant name="focus">
      <div class="w340"><TextField class="now" label="Nickname" value="olivier" /></div>
    </Variant>
    <Variant name="saving (disabled)">
      <div class="w340">
        <TextField disabled label="Nickname" saved="oli" value="olivier" />
      </div>
    </Variant>
    <Variant name="error with message">
      <div class="w340">
        <TextField
          error="Couldn't save your nickname. Try again."
          label="Nickname"
          saved="oli"
          value="olivier"
        />
      </div>
    </Variant>
  </Tile>

  <Tile id="code-field">
    <Variant isWide name={["filled", "current box with cursor"]}>
      <CodeField label="Example code" value="443" />
      <div aria-hidden="true" class="boxes">
        {#each ["4", "4", "3"] as digit}<span class="field code">{digit}</span>{/each}
        <span class="field code now"><i /></span>
        <span class="field code" />
        <span class="field code" />
      </div>
    </Variant>
    <Variant isWide name="empty"><CodeField label="Empty example code" /></Variant>
    <Variant isWide name="disabled">
      <CodeField disabled label="Disabled example code" value="443135" />
    </Variant>
    <Variant isWide name="hidden digits (streamer mode)">
      <CodeField isHidden label="Hidden example code" value="4431" />
    </Variant>
  </Tile>
</Group>

<style>
  .reacts {
    --picks-width: min(100vw - 66px, 371px);
    --picks-bottom: 56px;
    position: relative;
    width: min(100vw - 66px, 371px);
    height: 330px;
  }
  .reacts.low {
    width: 46px;
    height: 46px;
  }

  .w160 {
    width: 160px;
  }

  .w220 {
    width: 220px;
  }

  .w260 {
    width: 260px;
    max-width: 100%;
  }

  .w300 {
    width: 302px;
    max-width: 100%;
  }

  .w340 {
    width: 340px;
    max-width: 100%;
  }

  .stack {
    display: grid;
    gap: 20px;
  }

  .line {
    display: flex;
    flex-flow: row wrap;
    align-items: center;
    justify-content: center;
    gap: 18px 14px;
    max-width: 100%;
  }

  .states {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
    gap: 24px 20px;
    width: 100%;
  }

  .states :global(figure),
  .states .btn {
    width: 100%;
  }

  .boxes {
    display: flex;
    gap: 7.6px;
  }

  .narrow {
    grid-template-columns: repeat(auto-fit, minmax(72px, 1fr));
  }

  .label {
    display: block;
    margin: 0 4px 8px;
    font-size: 17px;
  }

  .try {
    display: flex;
    align-items: center;
    gap: 12px;
  }
</style>
