import { behaveLikeAnApp } from "$lib/like_an_app"
import { finishOpening, isCovered } from "$lib/opening"

// SvelteKit runs this file before anything else, so the loading screen doesn't wait for the page it
// covers
if (isCovered()) {
  import("$lib/design/later")
    .then(({ openApp }) => openApp())
    .catch((error) => console.error("Couldn't show the loading screen:", error))
    .finally(finishOpening)
}

behaveLikeAnApp()
