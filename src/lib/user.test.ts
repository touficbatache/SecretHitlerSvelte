import { expect, test } from "@playwright/test"

import { userFromAccount } from "$lib/user"

type Account = Parameters<typeof userFromAccount>[0]

/** An account with these sign-in methods, and the name each of them gives. */
function account(
  overrides: Partial<Account>,
  methods: Record<string, string | null> = { phone: null },
): Account {
  return {
    uid: "uid",
    displayName: null,
    phoneNumber: null,
    email: null,
    emailVerified: false,
    providerData: Object.entries(methods).map(([providerId, displayName]) => ({
      providerId,
      displayName,
      uid: "",
      email: null,
      phoneNumber: null,
      photoURL: null,
    })),
    ...overrides,
  }
}

test("a phone account has a nickname, a number and no email", () => {
  expect(userFromAccount(account({ displayName: "alice", phoneNumber: "+15550000001" }))).toEqual({
    uid: "uid",
    name: "alice",
    googleName: undefined,
    googleEmail: undefined,
    phoneNumber: "+15550000001",
    email: undefined,
    emailVerified: false,
    signInMethods: ["phone"],
  })
})

test("an account with an email says whether it is verified, and every way to sign in", () => {
  const user: ReturnType<typeof userFromAccount> = userFromAccount(
    account({ email: "alice@example.com", emailVerified: true }, { phone: null, password: null }),
  )
  expect(user.email).toBe("alice@example.com")
  expect(user.emailVerified).toBe(true)
  expect(user.signInMethods).toEqual(["phone", "password"])
})

test("the email of a Google account can be another one than the account's", () => {
  const withGoogle: Account = account({ email: "alice@example.com" }, { "google.com": null })
  withGoogle.providerData[0] = { ...withGoogle.providerData[0], email: "alice@gmail.com" }
  const user: ReturnType<typeof userFromAccount> = userFromAccount(withGoogle)
  expect(user.email).toBe("alice@example.com")
  expect(user.googleEmail).toBe("alice@gmail.com")
})

test("the name of a Google account isn't a nickname", () => {
  const google: Record<string, string> = { "google.com": "Alice Smith" }
  const newcomer: ReturnType<typeof userFromAccount> = userFromAccount(
    account({ displayName: "Alice Smith" }, google),
  )
  expect(newcomer.name).toBeUndefined()
  expect(newcomer.googleName).toBe("Alice Smith")
  expect(userFromAccount(account({ displayName: "alice" }, google)).name).toBe("alice")
  expect(userFromAccount(account({ displayName: null }, google)).name).toBeUndefined()
})
