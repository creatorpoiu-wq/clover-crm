import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/utils/supabase/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { checkRateLimit } from '@/lib/rate-limit';

const aiDraftSchema = z.object({
  inquiryId: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]),
});

// Agent selector — picks the right agent based on inquiry context
function selectAgent(agents: any[], inquiryType: string, pipelineStage: string): any {
  const type = (inquiryType || '').toLowerCase();
  const stage = (pipelineStage || '').toLowerCase();

  // Kasey handles new leads and form submissions
  if (stage.includes('new') || type.includes('form') || type.includes('inquiry')) {
    const kasey = agents.find(a => a.Name?.toLowerCase() === 'kasey');
    if (kasey) return kasey;
  }

  // Kaison handles active/booked projects
  if (stage.includes('booked') || stage.includes('signed') || stage.includes('active') || stage.includes('contract')) {
    const kaison = agents.find(a => a.Name?.toLowerCase() === 'kaison');
    if (kaison) return kaison;
  }

  // Chris handles everything else (admin / general)
  const chris = agents.find(a => a.Name?.toLowerCase() === 'chris');
  if (chris) return chris;

  // Fall back to the first active agent
  return agents[0];
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(req, {
      key: `ai-draft:${user.id}`,
      limit: 20,
      windowSeconds: 600,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Rate limit reached for AI drafts. Please try again shortly.' },
        { status: 429 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ success: false, error: 'AI drafting is not configured on the server.' }, { status: 500 });
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = aiDraftSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Valid inquiryId is required.' }, { status: 400 });
    }
    const inquiryId = Number(parsed.data.inquiryId);

    // 1. Fetch the inquiry with contact info and pipeline stage
    const { data: inquiry, error: inqError } = await supabase
      .from('Inquiries')
      .select(`
        Inquiry_ID,
        Service_Type,
        Pipeline_Stage,
        Event_Date,
        Contacts!inner ( Name, Email )
      `)
      .eq('Inquiry_ID', inquiryId)
      .eq('user_id', user.id)
      .single();

    if (inqError || !inquiry) {
      return NextResponse.json({ success: false, error: 'Inquiry not found' }, { status: 404 });
    }

    const contact = (inquiry as any).Contacts;

    // 2. Fetch last 10 messages in the thread for context
    const { data: thread } = await supabase
      .from('Communications')
      .select('Last_Contact_By, Last_Contact_Date, Message')
      .eq('Inquiry_ID', inquiryId)
      .eq('user_id', user.id)
      .order('Last_Contact_Date', { ascending: false })
      .limit(10);

    const threadContext = (thread || [])
      .reverse()
      .map(m => `[${m.Last_Contact_By} — ${new Date(m.Last_Contact_Date).toLocaleDateString()}]:\n${m.Message}`)
      .join('\n\n---\n\n');

    // 3. Fetch active agents
    const { data: agents, error: agentsError } = await supabase
      .from('Agents')
      .select('*')
      .eq('Is_Active', true);

    if (agentsError || !agents || agents.length === 0) {
      return NextResponse.json({ success: false, error: 'No active agents found. Please configure your team in the Team page.' }, { status: 400 });
    }

    // 4. Select best agent for this inquiry
    const agent = selectAgent(agents, (inquiry as any).Service_Type, (inquiry as any).Pipeline_Stage);

    // 4b. Check live studio calendar availability & active packages for accuracy
    const rawEventDate = (inquiry as any).Event_Date ? String((inquiry as any).Event_Date).slice(0, 10) : '';
    let availabilityNote = 'Event date not yet specified by client.';
    let availabilityStatus: 'unknown' | 'open' | 'conflict' = 'unknown';

    if (rawEventDate && /^\d{4}-\d{2}-\d{2}$/.test(rawEventDate)) {
      const [{ data: conflictingBookings }, { data: blockedDates }] = await Promise.all([
        supabase
          .from('Inquiries')
          .select('Inquiry_ID, Service_Type, Pipeline_Stage')
          .eq('user_id', user.id)
          .eq('Event_Date', rawEventDate)
          .neq('Inquiry_ID', inquiryId)
          .in('Pipeline_Stage', ['Booked', 'Contract Signed', 'Active Project']),
        supabase
          .from('BlockedDates')
          .select('Date, Reason')
          .eq('user_id', user.id)
          .eq('Date', rawEventDate),
      ]);

      if ((conflictingBookings && conflictingBookings.length > 0) || (blockedDates && blockedDates.length > 0)) {
        availabilityStatus = 'conflict';
        const reason = blockedDates?.[0]?.Reason || conflictingBookings?.[0]?.Service_Type || 'another booked event';
        availabilityNote = `WARNING — ${rawEventDate} is ALREADY BOOKED / BLOCKED (${reason}). Politely let the client know this exact date is currently unavailable and offer adjacent dates or associate coverage if appropriate.`;
      } else {
        availabilityStatus = 'open';
        availabilityNote = `CONFIRMED OPEN — ${rawEventDate} is currently OPEN on the studio calendar! Confirm we are available for their date.`;
      }
    }

    const [{ data: packages }, { data: studioCfg }] = await Promise.all([
      supabase
        .from('Packages')
        .select('Title, Price, Category, Description')
        .eq('user_id', user.id)
        .limit(8),
      supabase
        .from('AppConfig')
        .select('Company_Name')
        .eq('user_id', user.id)
        .single(),
    ]);

    const packagesContext =
      packages && packages.length > 0
        ? packages
            .map((p: any) => `- ${p.Title} (${p.Category || 'Package'}): $${p.Price}${p.Description ? ` — ${String(p.Description).slice(0, 110)}` : ''}`)
            .join('\n')
        : 'Custom studio packages available upon consultation.';

    // 5. Build Gemini prompt
    const systemPrompt = agent.System_Instructions;

    const userPrompt = `You are responding to a client email on behalf of ${studioCfg?.Company_Name || 'your photography studio'}.

CLIENT INFO:
- Name: ${contact.Name}
- Email: ${contact.Email}
- Service: ${(inquiry as any).Service_Type || 'Photography'}
- Pipeline Stage: ${(inquiry as any).Pipeline_Stage || 'New Inquiry'}
${rawEventDate ? `- Requested Event Date: ${rawEventDate}` : ''}

LIVE STUDIO CALENDAR AVAILABILITY:
${availabilityNote}

STUDIO PACKAGES & PRICING REFERENCE (use only if client asks about pricing or packages):
${packagesContext}

CONVERSATION THREAD (most recent at the bottom):
${threadContext || 'No previous messages — this is a new inquiry or first contact.'}

TASK:
Write a professional, warm email reply to the most recent client message. 
- Match the persona and tone from your instructions above
- Respect the LIVE STUDIO CALENDAR AVAILABILITY status above (never promise a date marked ALREADY BOOKED / BLOCKED)
- Keep it concise (2-4 short paragraphs max)
- Use the client's first name
- Do NOT include a subject line in the body
- End with your name and role as the sign-off

Reply only with the email body — no subject line, no extra commentary.`;

    // 6. Call Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      systemInstruction: systemPrompt,
    });

    const result = await model.generateContent(userPrompt);
    const draftBody = result.response.text();

    const clientFirstName = contact.Name?.split(' ')[0] || contact.Name;
    const subject = `Re: ${(inquiry as any).Service_Type || 'Your Inquiry'} — ${clientFirstName}`;

    // 7. Save draft to database
    const { data: rawDraft, error: draftError } = await supabase
      .from('Email_Drafts')
      .insert({
        Inquiry_ID: inquiryId,
        Agent_ID: agent.Agent_ID,
        Subject: subject,
        Body: draftBody,
        Status: 'draft',
      })
      .select('*, Inquiries(Contact_ID, Contacts(Name, Email)), Agents(Name, Role)')
      .single();

    if (draftError) throw draftError;

    const draft = {
      ...rawDraft,
      Inquiries: rawDraft.Inquiries
        ? {
            Contact_ID: rawDraft.Inquiries.Contact_ID,
            Contact_Name: rawDraft.Inquiries.Contacts?.Name || contact.Name || '',
            Email: rawDraft.Inquiries.Contacts?.Email || contact.Email || '',
          }
        : null,
    };

    return NextResponse.json({ success: true, draft, availabilityStatus });
  } catch (error: any) {
    console.error('AI Draft Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
