import { redirect } from "@sveltejs/kit"

import type { PageLoad } from "./$types"

import { hasSignOutReason } from "$lib/sign_out_reason"

export const load: PageLoad = async ({ parent }) => {
  const { user } = await parent()

  // The login page is where they read why the app signed them out
  if (!user && hasSignOutReason()) {
    redirect(302, "/login")
  }
}
