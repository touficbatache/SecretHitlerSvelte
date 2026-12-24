import { expect, test } from "@playwright/test"

import { apiBaseURL } from "$lib/api_url"

/** Where a call to `endpoint` goes, built the way api_client.ts builds it. */
function callURL(apiURL: string, endpoint: string): string {
  return new URL(endpoint, apiBaseURL(apiURL)).toString()
}

test("a PUBLIC_API_URL without its final slash still reaches the API", () => {
  expect(apiBaseURL("https://europe-west1-project.cloudfunctions.net/api")).toBe(
    "https://europe-west1-project.cloudfunctions.net/api/",
  )
  expect(callURL("https://europe-west1-project.cloudfunctions.net/api", "action")).toBe(
    "https://europe-west1-project.cloudfunctions.net/api/action",
  )
  // What the missing slash did before: the function's name was dropped from every call
  expect(new URL("action", "https://europe-west1-project.cloudfunctions.net/api").toString()).toBe(
    "https://europe-west1-project.cloudfunctions.net/action",
  )
})

test("a PUBLIC_API_URL that already ends with a slash is left as it is", () => {
  expect(apiBaseURL("https://host/api/")).toBe("https://host/api/")
  expect(callURL("https://host/api/", "advance")).toBe("https://host/api/advance")
})

test("an API at the root of its host works with or without the slash", () => {
  expect(callURL("http://localhost:5001", "newGame")).toBe("http://localhost:5001/newGame")
  expect(callURL("http://localhost:5001/", "newGame")).toBe("http://localhost:5001/newGame")
})
