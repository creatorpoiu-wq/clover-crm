export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim();
    if (q.length < 2) {
      return NextResponse.json({ success: true, results: [] });
    }

    const pattern = `%${q.replace(/[%_,]/g, '')}%`;

    const [
      { data: contacts },
      { data: inquiries },
      { data: galleries },
      { data: templates },
    ] = await Promise.all([
      supabase
        .from('Contacts')
        .select('Contact_ID, Name, Email, Phone, Status')
        .eq('user_id', user.id)
        .or(`Name.ilike.${pattern},Email.ilike.${pattern},Phone.ilike.${pattern}`)
        .limit(6),
      supabase
        .from('Inquiries')
        .select('Inquiry_ID, Contact_ID, Service_Type, Pipeline_Stage, Event_Date, Contacts(Name)')
        .eq('user_id', user.id)
        .or(`Service_Type.ilike.${pattern},Pipeline_Stage.ilike.${pattern}`)
        .limit(6),
      supabase
        .from('Galleries')
        .select('Gallery_ID, Title, Client_Name, Slug, Is_Published')
        .eq('User_ID', user.id)
        .or(`Title.ilike.${pattern},Client_Name.ilike.${pattern},Slug.ilike.${pattern}`)
        .limit(6),
      supabase
        .from('EmailTemplates')
        .select('Template_ID, Title, Subject, Type')
        .eq('user_id', user.id)
        .or(`Title.ilike.${pattern},Subject.ilike.${pattern}`)
        .limit(5),
    ]);

    const results: Array<{
      id: string;
      category: 'Contact' | 'Project' | 'Gallery' | 'Template';
      title: string;
      subtitle: string;
      href: string;
    }> = [];

    (contacts || []).forEach((c: any) => {
      results.push({
        id: `contact-${c.Contact_ID}`,
        category: 'Contact',
        title: c.Name || 'Unnamed Contact',
        subtitle: [c.Email, c.Phone, c.Status].filter(Boolean).join(' • ') || 'Contact Profile',
        href: `/dashboard/contacts/${c.Contact_ID}`,
      });
    });

    (inquiries || []).forEach((inq: any) => {
      const contactName = Array.isArray(inq.Contacts)
        ? inq.Contacts[0]?.Name
        : inq.Contacts?.Name;
      results.push({
        id: `inquiry-${inq.Inquiry_ID}`,
        category: 'Project',
        title: `${contactName || 'Client'} — ${inq.Service_Type || 'Project'}`,
        subtitle: [inq.Pipeline_Stage, inq.Event_Date].filter(Boolean).join(' • '),
        href: inq.Contact_ID ? `/dashboard/contacts/${inq.Contact_ID}` : '/dashboard/pipeline',
      });
    });

    (galleries || []).forEach((g: any) => {
      results.push({
        id: `gallery-${g.Gallery_ID}`,
        category: 'Gallery',
        title: g.Title || g.Client_Name || 'Untitled Gallery',
        subtitle: `${g.Client_Name || 'No client'} • ${g.Is_Published ? 'Published' : 'Draft'}`,
        href: `/dashboard/galleries/${g.Gallery_ID}`,
      });
    });

    (templates || []).forEach((t: any) => {
      results.push({
        id: `template-${t.Template_ID}`,
        category: 'Template',
        title: t.Title || 'Untitled Template',
        subtitle: t.Subject || t.Type || 'Template',
        href: `/dashboard/templates`,
      });
    });

    return NextResponse.json({ success: true, results });
  } catch (error: any) {
    console.error('Global Search API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
