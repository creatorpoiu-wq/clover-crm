import { type NextRequest, NextResponse } from 'next/server'
import { updateSession } from '@/utils/supabase/middleware'

export async function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const hostname = request.headers.get('host') || '';

  // Handle Custom Domains
  // If the host is not localhost and not our vercel app domain
  if (
    hostname !== 'localhost:3000' && 
    !hostname.includes('vercel.app') && 
    !hostname.includes('localhost')
  ) {
    // If they hit the root of the custom domain, redirect to their configured business Website
    if (url.pathname === '/') {
      try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        
        const cleanHost = hostname.split(':')[0].toLowerCase().trim();
        if (supabaseUrl && supabaseKey && /^[a-z0-9.-]+$/.test(cleanHost)) {
          const res = await fetch(`${supabaseUrl}/rest/v1/AppConfig?Custom_Domain=eq.${encodeURIComponent(cleanHost)}&select=Website`, {
            headers: {
              'apikey': supabaseKey,
              'Authorization': `Bearer ${supabaseKey}`
            }
          });
          
          if (res.ok) {
            const data = await res.json();
            if (data && data.length > 0 && data[0].Website) {
              let targetUrl = String(data[0].Website).trim();
              if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
                targetUrl = `https://${targetUrl}`;
              }
              try {
                const parsed = new URL(targetUrl);
                if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
                  return NextResponse.redirect(parsed.toString());
                }
              } catch {
                // Ignore malformed redirect URL
              }
            }
          }
        }
      } catch (e) {
        console.error('Middleware Custom Domain Error:', e);
      }
    }
  }

  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
