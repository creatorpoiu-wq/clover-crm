import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const params = await props.params;
    const id = params.id;

    if (!id) {
      return NextResponse.json({ success: false, error: "Missing Communication ID" }, { status: 400 });
    }

    const { error } = await supabase
      .from('Communications')
      .delete()
      .eq('Comm_ID', id)
      .eq('user_id', user.id);

    if (error) throw error;
    
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Communications DELETE Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
