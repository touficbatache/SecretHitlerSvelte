<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import { T } from "@threlte/core"
  import { quadIn } from "svelte/easing"
  import { type Tweened, tweened } from "svelte/motion"

  import RoundedPlaneGeometry from "$lib/components/three/RoundedPlaneGeometry.svelte"
  import type { Policy } from "$lib/game_data"
  import { attachMaterial, usePicture } from "$lib/three_helper"

  export let policy: Policy
  export let x: number
  /** Falls into place when it appears, instead of being there from the start. */
  export let drops: boolean = false

  /** Lying on the board. */
  const PLACED_Z: number = 0.25
  const DROP_HEIGHT: number = 6
  const DROP_MS: number = 700

  // Accelerates like a falling card. It starts slowly, while the window over the board fades out
  const z: Tweened<number> = tweened(PLACED_Z + (drops ? DROP_HEIGHT : 0), {
    duration: DROP_MS,
    easing: quadIn,
  })
  if (drops) z.set(PLACED_Z)
</script>

<T.Mesh position.x={x} position.z={$z} castShadow>
  <RoundedPlaneGeometry args={[3.5, 4.9, 0.2]} />
  {#each [`/policy_${policy}.png`, "/policy_backcover.png", "/policy_side.png"] as picture, i}
    {#await usePicture(picture) then texture}
      <T.MeshStandardMaterial
        map={texture}
        attach={(parent, self) => attachMaterial(parent, self, i)}
      />
    {/await}
  {/each}
</T.Mesh>
