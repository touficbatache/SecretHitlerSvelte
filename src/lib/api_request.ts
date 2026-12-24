/**
 * How long a request may take. Longer than the 15 seconds the API waits for a busy game, so its
 * GAME_BUSY answer arrives before the app gives up on the request.
 */
export const REQUEST_TIMEOUT_MS: number = 20_000

export interface RequestOptions {
  /**
   * The player's ID token, or undefined when nobody is signed in. Called for every request, so
   * the token is never a stale copy; `forceRefresh` asks for a new one.
   */
  getToken: (forceRefresh: boolean) => Promise<string | undefined>
  fetch?: typeof fetch
  timeoutMs?: number
}

/**
 * POSTs to the API as the signed-in player.
 *
 * A 401 is retried once with a new token: the API answers it before doing anything, when the
 * token has expired or it couldn't check it just then. A second 401 is returned as it is.
 *
 * @throws if no answer arrives (no network, timeout) or the token can't be read.
 */
export async function authorizedPost(
  url: string,
  body: string | undefined,
  { getToken, fetch: send = fetch, timeoutMs = REQUEST_TIMEOUT_MS }: RequestOptions,
): Promise<Response> {
  const res: Response = await post(send, url, body, await getToken(false), timeoutMs)
  if (res.status !== 401) return res

  const newToken: string | undefined = await getToken(true)
  if (newToken === undefined) return res
  return post(send, url, body, newToken, timeoutMs)
}

async function post(
  send: typeof fetch,
  url: string,
  body: string | undefined,
  token: string | undefined,
  timeoutMs: number,
): Promise<Response> {
  const controller: AbortController = new AbortController()
  const timer: ReturnType<typeof setTimeout> = setTimeout(
    () => controller.abort(new Error(`No answer after ${timeoutMs} ms`)),
    timeoutMs,
  )
  try {
    return await send(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json; charset=utf-8",
        ...(token !== undefined ? { Authorization: `Bearer ${token}` } : {}),
      },
      body,
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}
