/**
 * The API's address as the app needs it: ending with "/".
 *
 * Every endpoint is resolved against it, like a link on a web page (see callApi in
 * api_client.ts), and a link replaces whatever follows the address's last "/". Without the final
 * "/", "https://host/api" plus "action" gives "https://host/action": every call misses the API.
 */
export function apiBaseURL(value: string): string {
  return value.endsWith("/") ? value : `${value}/`
}
