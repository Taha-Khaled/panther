// A guest order's secret token from the URL (`/order/{token}`). Pure. The API issues URL-safe
// tokens (letters, digits, `-` and `_`); anything else is a 404 before any API call.

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{8,200}$/

export function parseOrderToken(value: string): string | null {
  return TOKEN_PATTERN.test(value) ? value : null
}
