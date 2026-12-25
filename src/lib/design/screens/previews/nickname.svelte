<script lang="ts">
  import Nickname from "$lib/design/screens/Nickname.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import Screen from "$lib/design/screens/Screen.svelte"

  let nickname: string = ""
  let error: string = ""

  function save() {
    if (nickname === "") error = "Enter a nickname"
    else openPreview("home")
  }
</script>

<Screen />
<Nickname bind:error bind:nickname on:save={save} />
