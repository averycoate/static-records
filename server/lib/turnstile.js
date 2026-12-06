// off unless TURNSTILE_SECRET_KEY is set (test keys are in .env.example)
export const turnstileOn = () => Boolean(process.env.TURNSTILE_SECRET_KEY);

export async function humanCheck(token, ip) {
  if (!turnstileOn()) return true;
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: process.env.TURNSTILE_SECRET_KEY,
        response: String(token),
        ...(ip ? { remoteip: ip } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    return data.success === true;
  } catch (err) {
    console.error('turnstile:', err.message);
    return false;
  }
}
