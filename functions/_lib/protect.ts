// SERVER ONLY. Abuse protection.

/** Best effort burst limit, held in memory per server instance. It slows scripts down; add a
 *  Cloudflare rate limiting rule for /api/* as the firm limit (see README). */
const hits = new Map<string, number[]>()
export function tooMany(key: string, max: number, now: number, windowMs = 10 * 60 * 1000): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > max
}

/** Runs tasks with the same key one at a time, so double requests cannot create two rows. */
const queues = new Map<string, Promise<unknown>>()
export function oneAtATime<T>(key: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) ?? Promise.resolve()).then(task, task)
  const settled = run.catch(() => {})
  queues.set(key, settled)
  void settled.then(() => { if (queues.get(key) === settled) queues.delete(key) })
  return run
}

export async function verifyTurnstile(secret: string, token: string | undefined, ip: string | null): Promise<boolean> {
  if (!token) return false
  const form = new URLSearchParams({ secret, response: token })
  if (ip) form.set('remoteip', ip)
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form.toString(),
  })
  return res.ok && ((await res.json()) as { success: boolean }).success === true
}
