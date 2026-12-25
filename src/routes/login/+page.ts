import { redirect } from "@sveltejs/kit"

import type { PageLoad } from "./$types"

import { pathAfterLogin } from "$lib/join_link"

export const load: PageLoad = async ({ parent, url }) => {
  const { user } = await parent()

  // Runs again once the player has signed in. `next` is the join link they opened signed out.
  if (user) {
    redirect(302, pathAfterLogin(url.searchParams.get("next")))
  }
}
