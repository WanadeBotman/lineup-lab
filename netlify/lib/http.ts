/** Small helpers shared by the API functions. */

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })

export const fail = (status: number, error: string) => json({ error }, status)

export async function readJSON(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json()
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** The last path segment after `prefix`, e.g. the code in /api/bookings/ABC123. */
export function tail(req: Request, prefix: string) {
  const path = new URL(req.url).pathname
  return path.startsWith(prefix + '/') ? decodeURIComponent(path.slice(prefix.length + 1)) : ''
}
