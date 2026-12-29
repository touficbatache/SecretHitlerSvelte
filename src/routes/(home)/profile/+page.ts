import { redirect } from "@sveltejs/kit"

import type { PageLoad } from "./$types"

import { usesNewLook } from "$lib/new_look"

export const load: PageLoad = async ({ parent }) => {
  const { user } = await parent()

  if (!user) {
    redirect(302, "/login")
  }
  // Today's look has the nickname on the home page, and no profile
  if (!usesNewLook()) {
    redirect(302, "/account")
  }
}
