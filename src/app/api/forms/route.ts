import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: userAuth } = await supabase.auth.getUser();
    
    if (!userAuth.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('Forms')
      .select('id, title, description, fields, theme_color, auto_reply_message, created_at')
      .eq('user_id', userAuth.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Fetch lightweight submission counts from Communications logged by public-forms/submit
    const { data: formComms } = await supabase
      .from('Communications')
      .select('Message')
      .eq('user_id', userAuth.user.id)
      .like('Message', 'Submitted form:%');

    const submissionCountsByTitle = new Map<string, number>();
    (formComms || []).forEach((row: any) => {
      const msg = typeof row.Message === 'string' ? row.Message : '';
      const firstLine = msg.split('\n')[0] || '';
      const formTitle = firstLine.replace(/^Submitted form:\s*/i, '').trim().toLowerCase();
      if (formTitle) {
        submissionCountsByTitle.set(formTitle, (submissionCountsByTitle.get(formTitle) || 0) + 1);
      }
    });

    const enrichedForms = (data || []).map((f: any) => {
      const rawFields = Array.isArray(f.fields) ? f.fields : [];
      const userFields = rawFields.filter((fld: any) => fld && fld.type !== '_style_config');
      const labels = userFields.map((fld: any) => String(fld.label || '').toLowerCase());
      const structuredLabels: string[] = [];
      if (labels.some((l: string) => l.includes('service') || l.includes('package') || l.includes('session'))) {
        structuredLabels.push('Service');
      }
      if (labels.some((l: string) => l.includes('date'))) {
        structuredLabels.push('Event Date');
      }
      if (labels.some((l: string) => l.includes('venue') || l.includes('location'))) {
        structuredLabels.push('Venue');
      }
      if (labels.some((l: string) => l.includes('coverage') || l.includes('length') || l.includes('hour'))) {
        structuredLabels.push('Coverage');
      }
      if (labels.some((l: string) => l.includes('hear') || l.includes('referral') || l.includes('source'))) {
        structuredLabels.push('Lead Source');
      }

      const key = String(f.title || '').trim().toLowerCase();
      return {
        id: f.id,
        title: f.title,
        description: f.description,
        theme_color: f.theme_color,
        created_at: f.created_at,
        field_count: userFields.length,
        submission_count: submissionCountsByTitle.get(key) || 0,
        has_auto_reply: Boolean(f.auto_reply_message && String(f.auto_reply_message).trim()),
        structured_field_labels: structuredLabels,
      };
    });

    return NextResponse.json({ success: true, forms: enrichedForms });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: userAuth } = await supabase.auth.getUser();
    
    if (!userAuth.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { title, description, fields, theme_color, submit_text, success_message, auto_reply_message, questionnaire_link, questionnaire_button_text } = body;

    if (!title) {
      return NextResponse.json({ success: false, error: 'Title is required' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('Forms')
      .insert({
        user_id: userAuth.user.id,
        title,
        description,
        fields: fields || [],
        theme_color: theme_color || '#0f172a',
        submit_text: submit_text || 'Submit',
        success_message: success_message || 'Thank you! Your submission has been received.',
        auto_reply_message: auto_reply_message || null,
        questionnaire_link: questionnaire_link || null,
        questionnaire_button_text: questionnaire_button_text || 'Complete Intake Questionnaire',
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, form: data });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
