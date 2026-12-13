import { createHash } from 'crypto';

/**
 * Computes a deterministic SHA-256 hex digest of the canonical contract HTML body.
 * Kept server-only because it uses Node's `crypto` module.
 */
export function computeContractHashSha256(contractHtml: string): string {
  const normalized = (contractHtml || '').trim();
  return createHash('sha256').update(normalized, 'utf8').digest('hex');
}

export function extractRequestAuditInfo(req: Request): {
  ipAddress: string;
  userAgent: string;
} {
  const forwarded = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  const ipAddress =
    (forwarded ? forwarded.split(',')[0].trim() : '') ||
    (realIp ? realIp.trim() : '') ||
    'unknown';
  const userAgent = (req.headers.get('user-agent') || 'unknown').slice(0, 300);
  return { ipAddress, userAgent };
}
