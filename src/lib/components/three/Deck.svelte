<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import { T } from "@threlte/core"
  import { DEG2RAD } from "three/src/math/MathUtils.js"

  import RoundedPlaneGeometry from "$lib/components/three/RoundedPlaneGeometry.svelte"
  import { attachMaterial, usePicture } from "$lib/three_helper"

  export let policies: string[] = []
  export let type: "draw" | "discard" | undefined = undefined

  $: cardMaterial = type === "draw" ? "/pile_draw.png" : "/pile_discard.png"

  /** The materials of a policy card's faces: front, back and side. */
  function getPolicyFaceMaterials(policy: string): string[] {
    return [0, 1, 2].map((index: number) => getPolicyFaceMaterial(policy, index))
  }

  function getPolicyFaceMaterial(policy: string, index: number) {
    if (index === 0) {
      return policy === "liberal"
        ? "/policy_liberal.png"
        : policy === "fascist"
        ? "/policy_fascist.png"
        : "/policy_backcover.png"
    }
    if (index === 1) {
      return "/policy_backcover.png"
    }
    return "/policy_side.png"
  }
</script>

{#if type !== undefined}
  <T.Mesh position.y={-0.25} castShadow receiveShadow>
    <RoundedPlaneGeometry args={[4.48, 6.4, 0.05]} />
    {#each [cardMaterial, cardMaterial, "#fff"] as material, i}
      {#if material.startsWith("/")}
        {#await usePicture(material) then texture}
          <T.MeshStandardMaterial
            map={texture}
            attach={(parent, self) => attachMaterial(parent, self, i)}
          />
        {/await}
      {:else}
        <T.MeshStandardMaterial
          color={material}
          attach={(parent, self) => attachMaterial(parent, self, i)}
        />
      {/if}
    {/each}
  </T.Mesh>
{/if}
<T.Group position.z={0.125}>
  {#each policies as policy, index}
    <T.Mesh position.z={0.2 * index} rotation.y={DEG2RAD * 180} castShadow>
      <RoundedPlaneGeometry args={[3.5, 4.9, 0.2]} />
      {#each getPolicyFaceMaterials(policy) as material, i}
        {#if material.startsWith("/")}
          {#await usePicture(material) then texture}
            <T.MeshStandardMaterial
              map={texture}
              attach={(parent, self) => attachMaterial(parent, self, i)}
            />
          {/await}
        {:else}
          <T.MeshStandardMaterial
            color={material}
            attach={(parent, self) => attachMaterial(parent, self, i)}
          />
        {/if}
      {/each}
    </T.Mesh>
  {/each}
</T.Group>
