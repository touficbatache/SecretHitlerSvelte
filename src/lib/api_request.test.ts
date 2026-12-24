import { expect, test } from "@playwright/test"

import { authorizedPost } from "$lib/api_request"

interface Sent {
  url: string
  body: unknown
  authorization: string | undefined
}

interface FakeFetch {
  fetch: typeof fetch
  sent: Sent[]
}

/** A fake fetch: answers with `responses` in order, and records what it was sent. */
function fakeFetch(responses: Response[]): FakeFetch {
  const sent: Sent[] = []
  return {
    sent,
    fetch: (async (url: string, init: RequestInit) => {
      sent.push({
        url,
        body: init.body,
        authorization: (init.headers as Record<string, string>).Authorization,
      })
      return responses.shift() as Response
    }) as typeof fetch,
  }
}

interface FakeTokens {
  getToken: (forceRefresh: boolean) => Promise<string | undefined>
  /** The `forceRefresh` of each call. */
  asked: boolean[]
}

/** A fake login: each forced refresh gives the next token. */
function fakeTokens(tokens: (string | undefined)[]): FakeTokens {
  const asked: boolean[] = []
  let current: number = 0
  return {
    asked,
    getToken: async (forceRefresh: boolean) => {
      asked.push(forceRefresh)
      if (forceRefresh) current++
      return tokens[current]
    },
  }
}

const unauthenticated: () => Response = () =>
  new Response(JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "Not logged in" } }), {
    status: 401,
  })

test("every request asks for the current token, so a renewed one is used", async () => {
  const api: FakeFetch = fakeFetch([new Response("{}"), new Response("{}")])
  let token: string = "token-1"
  const getToken: () => Promise<string> = async () => token

  await authorizedPost("https://api/vote", "{}", { getToken, fetch: api.fetch })
  // The login renews the token in the background, about every hour
  token = "token-2"
  await authorizedPost("https://api/vote", "{}", { getToken, fetch: api.fetch })

  expect(api.sent.map((request) => request.authorization)).toEqual([
    "Bearer token-1",
    "Bearer token-2",
  ])
})

test("a 401 is retried once with a new token and the same body", async () => {
  const api: FakeFetch = fakeFetch([unauthenticated(), new Response('{"code":"123456"}')])
  const tokens: FakeTokens = fakeTokens(["expired", "fresh"])

  const res: Response = await authorizedPost("https://api/action", '{"actionId":"a"}', {
    getToken: tokens.getToken,
    fetch: api.fetch,
  })

  expect(res.status).toBe(200)
  expect(tokens.asked).toEqual([false, true])
  expect(api.sent).toEqual([
    { url: "https://api/action", body: '{"actionId":"a"}', authorization: "Bearer expired" },
    { url: "https://api/action", body: '{"actionId":"a"}', authorization: "Bearer fresh" },
  ])
})

test("a second 401 is returned, not retried again", async () => {
  const api: FakeFetch = fakeFetch([unauthenticated(), unauthenticated()])
  const tokens: FakeTokens = fakeTokens(["expired", "refused too"])

  const res: Response = await authorizedPost("https://api/action", "{}", {
    getToken: tokens.getToken,
    fetch: api.fetch,
  })

  expect(res.status).toBe(401)
  expect(api.sent).toHaveLength(2)
  expect(tokens.asked).toEqual([false, true])
})

test("signed out: the request goes without a token, and its 401 isn't retried", async () => {
  const api: FakeFetch = fakeFetch([unauthenticated()])

  const res: Response = await authorizedPost("https://api/action", "{}", {
    getToken: async () => undefined,
    fetch: api.fetch,
  })

  expect(res.status).toBe(401)
  expect(api.sent).toEqual([{ url: "https://api/action", body: "{}", authorization: undefined }])
})

test("other errors are returned as they are", async () => {
  const api: FakeFetch = fakeFetch([new Response("{}", { status: 409 })])
  const tokens: FakeTokens = fakeTokens(["token"])

  const res: Response = await authorizedPost("https://api/action", "{}", {
    getToken: tokens.getToken,
    fetch: api.fetch,
  })

  expect(res.status).toBe(409)
  expect(tokens.asked).toEqual([false])
})

test("a request with no answer is aborted after the timeout", async () => {
  let aborted: boolean = false
  // Never answers, like a connection that hangs
  const hangingFetch: typeof fetch = ((_url: string, init: RequestInit) =>
    new Promise((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => {
        aborted = true
        reject(init.signal?.reason)
      })
    })) as typeof fetch

  await expect(
    authorizedPost("https://api/action", "{}", {
      getToken: async () => "token",
      fetch: hangingFetch,
      timeoutMs: 20,
    }),
  ).rejects.toThrow("No answer after 20 ms")
  expect(aborted).toBe(true)
})

test("a token that can't be read fails the request", async () => {
  const api: FakeFetch = fakeFetch([])
  await expect(
    authorizedPost("https://api/action", "{}", {
      getToken: async () => {
        throw new Error("auth/network-request-failed")
      },
      fetch: api.fetch,
    }),
  ).rejects.toThrow("auth/network-request-failed")
  expect(api.sent).toHaveLength(0)
})
