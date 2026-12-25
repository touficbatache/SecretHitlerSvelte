import { PROJECT_ID, until } from "../e2e/helpers"

/**
 * How many processes to have running before the games. The functions emulator handles one request at
 * a time in each, and starts another for each request that finds them all busy.
 */
const API_PROCESSES: number = 8

/**
 * Starts the game API before the browsers. On a machine as busy as during the games, a new process
 * can take longer to load the API than the 20 seconds the app gives a request.
 */
export default async function globalSetup(): Promise<void> {
  const url: string = `http://127.0.0.1:5001/${PROJECT_ID}/europe-west1/api/getGamesForSelf`
  await Promise.all(
    Array.from({ length: API_PROCESSES }, () =>
      until(
        async () => {
          const res: Response | undefined = await fetch(url, { method: "POST" }).catch(
            () => undefined,
          )
          if (res?.ok) {
            throw new Error(
              "The game API doesn't check logins: remove DEV=true from functions/.env and functions/.env.local in its repository",
            )
          }
          // Refused, as it should be without an account: the API is there, and checks logins
          return res?.status === 401
        },
        'the game API to answer. Use "npm run test:full", which starts it',
        120_000,
      ),
    ),
  )
}
