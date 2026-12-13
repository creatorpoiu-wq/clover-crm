import { createHmac, timingSafeEqual } from 'crypto';

function getTrackingSecret(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'clover-comm-track'
  );
}

export function signCommTrackToken(userId: string, commId: string | number): string {
  const payload = `${String(userId)}:${String(commId)}`;
  return createHmac('sha256', getTrackingSecret())
    .update(payload)
    .digest('hex')
    .slice(0, 32);
}

export function verifyCommTrackToken(
  userId: string,
  commId: string | number,
  sig: string
): boolean {
  if (!userId || !commId || !sig) return false;
  const expected = signCommTrackToken(userId, commId);
  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(sig, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
