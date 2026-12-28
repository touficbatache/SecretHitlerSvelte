import { redirect } from "@sveltejs/kit"

import type { PageLoad } from "./$types"

import { keyFromHistoryPath } from "$lib/archive"

export const load: PageLoad = async ({ params, parent }): Promise<{ archivedKey?: string }> => {
  const { user } = await parent()

  if (!user) {
    redirect(302, "/login")
  }

  return { archivedKey: keyFromHistoryPath(params.id) }
}
