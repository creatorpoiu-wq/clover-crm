import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export const dynamic = 'force-dynamic';

/**
 * GET /api/desktop/auth
 * Fast session check for Clover Desktop startup splash screen.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { authenticated: false },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const { data: config } = await supabase
      .from('AppConfig')
      .select('Company_Name')
      .eq('user_id', user.id)
      .maybeSingle();

    return NextResponse.json(
      {
        authenticated: true,
        user: {
          id: user.id,
          email: user.email || '',
        },
        companyName: config?.Company_Name || '',
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[Desktop Auth GET] error:', err);
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
}

/**
 * POST /api/desktop/auth
 * Native Desktop Login, Sign Up, Password Reset, and Google OAuth initiation.
 * Uses the SSR Supabase client so authenticated session cookies are persisted directly
 * into Electron's `persist:clover-studio` session partition.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || 'signin').toLowerCase();
    const email = String(body?.email || '').trim();
    const password = String(body?.password || '');
    const fullName = String(body?.fullName || '').trim();
    const studioName = String(body?.studioName || '').trim();

    const origin =
      req.nextUrl.origin ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      'https://clover-crm.vercel.app';

    const supabase = await createClient();

    if (action === 'signin') {
      if (!email || !password) {
        return NextResponse.json(
          { success: false, error: 'Please enter your email address and password.' },
          { status: 400 }
        );
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 401 }
        );
      }

      return NextResponse.json({
        success: true,
        authenticated: true,
        user: data.user ? { id: data.user.id, email: data.user.email || '' } : null,
      });
    }

    if (action === 'signup') {
      if (!email || password.length < 6) {
        return NextResponse.json(
          {
            success: false,
            error: 'Please enter a valid email and a password of at least 6 characters.',
          },
          { status: 400 }
        );
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${origin}/auth/confirm`,
          data: {
            ...(fullName ? { full_name: fullName } : {}),
            ...(studioName ? { studio_name: studioName } : {}),
          },
        },
      });

      if (error) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 400 }
        );
      }

      // If immediate session was granted, seed studio name in AppConfig
      if (data.session?.user && studioName) {
        await supabase
          .from('AppConfig')
          .upsert(
            {
              user_id: data.session.user.id,
              Company_Name: studioName,
            },
            { onConflict: 'user_id' }
          )
          .select()
          .maybeSingle();
      }

      return NextResponse.json({
        success: true,
        authenticated: Boolean(data.session),
        requiresEmailConfirmation: !data.session,
      });
    }

    if (action === 'forgot') {
      if (!email) {
        return NextResponse.json(
          { success: false, error: 'Please enter your email address first.' },
          { status: 400 }
        );
      }

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/auth/confirm?next=/dashboard/settings`,
      });

      if (error) {
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: 'Password reset instructions have been sent to your email.',
      });
    }

    if (action === 'google') {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${origin}/auth/confirm?next=/dashboard`,
          skipBrowserRedirect: true,
        },
      });

      if (error || !data?.url) {
        return NextResponse.json(
          { success: false, error: error?.message || 'Unable to start Google sign-in.' },
          { status: 400 }
        );
      }

      return NextResponse.json({ success: true, url: data.url });
    }

    if (action === 'signout') {
      await supabase.auth.signOut();
      return NextResponse.json({ success: true, authenticated: false });
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported auth action.' },
      { status: 400 }
    );
  } catch (err: any) {
    console.error('[Desktop Auth POST] error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Authentication request failed.' },
      { status: 500 }
    );
  }
}
