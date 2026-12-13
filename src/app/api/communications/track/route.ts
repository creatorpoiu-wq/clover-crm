import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { verifyCommTrackToken } from '@/lib/comm-tracking';
import { mergeAppConfigEmailMeta } from '@/lib/app-config-meta';

// 1x1 transparent GIF bytes
const TRANSPARENT_GIF = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64'
);

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('u') || '';
  const commId = searchParams.get('c') || '';
  const sig = searchParams.get('sig') || '';

  if (verifyCommTrackToken(userId, commId, sig)) {
    try {
      const supabase = getServiceClient();
      const nowIso = new Date().toISOString();
      await mergeAppConfigEmailMeta(supabase, userId, (curr) => {
        const opensMap =
          curr._comm_opens && typeof curr._comm_opens === 'object'
            ? { ...curr._comm_opens }
            : {};
        const key = String(commId);
        const existing = opensMap[key] || {};
        opensMap[key] = {
          firstOpenedAt: existing.firstOpenedAt || nowIso,
          lastOpenedAt: nowIso,
          openCount: Number(existing.openCount || 0) + 1,
        };
        return { ...curr, _comm_opens: opensMap };
      });
    } catch (err) {
      console.error('Comm open tracking error:', err);
    }
  }

  return new NextResponse(new Uint8Array(TRANSPARENT_GIF), {
    status: 200,
    headers: {
      'Content-Type': 'image/gif',
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });
}
