import { redirect } from "@sveltejs/kit"

import type { PageLoad } from "./$types"

import { isGameCode, joinPath, loginPath } from "$lib/join_link"

export const load: PageLoad = async ({ params, parent }): Promise<{ codeToJoin?: string }> => {
  // A mistyped or cut link: the page says so, no need to sign in for that
  if (!isGameCode(params.code)) return {}

  const { user } = await parent()

  if (!user) {
    redirect(302, loginPath(joinPath(params.code)))
  }

  return { codeToJoin: params.code }
}
