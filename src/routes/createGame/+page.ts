import { redirect } from "@sveltejs/kit"

import type { PageLoad } from "./$types"

import { loginPath } from "$lib/join_link"

export const load: PageLoad = async ({ parent }) => {
  const { user } = await parent()

  if (!user) {
    redirect(302, loginPath("/createGame"))
  }
}
