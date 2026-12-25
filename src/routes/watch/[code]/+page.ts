import { redirect } from "@sveltejs/kit"

import type { PageLoad } from "./$types"

import { isGameCode } from "$lib/join_link"

export const load: PageLoad = async ({ params, parent }): Promise<{ codeToWatch?: string }> => {
  const { user } = await parent()

  if (!user) {
    redirect(302, "/login")
  }

  // Anything else can't be a game, and may not even be a valid path in the database
  return isGameCode(params.code) ? { codeToWatch: params.code } : {}
}
