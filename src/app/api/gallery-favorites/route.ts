import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  mergeAppConfigEmailMeta,
  parseEmailSettingsJson,
} from '@/lib/app-config-meta';

function getServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

interface GalleryProofingClientData {
  lists?: Record<string, number[]>;
  notes?: Record<string, string>;
  submittedAt?: string | null;
  submittedListName?: string | null;
  locked?: boolean;
}

function getProofingClientState(
  meta: Record<string, any>,
  galleryId: string | number,
  cleanEmail: string
): { clientState: GalleryProofingClientData; maxSelections: number } {
  const galKey = String(galleryId);
  const galProof = meta._gallery_proofing?.[galKey] || {};
  const clientsMap = galProof.clients || {};
  const clientState: GalleryProofingClientData = clientsMap[cleanEmail] || {};
  const maxSelections = Math.max(
    0,
    Number(meta._gallery_protection?.[galKey]?.maxProofingSelections) || 0
  );
  return { clientState, maxSelections };
}

// GET: Returns list of Media_ID's favorited by Client_Email + proofing metadata (lists, notes, lock)
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const galleryId = url.searchParams.get('galleryId');
    const email = url.searchParams.get('email');

    if (!galleryId || !email) {
      return NextResponse.json({ success: false, error: 'Missing required parameters' }, { status: 400 });
    }

    const supabase = getServiceClient();
    const cleanEmail = email.toLowerCase().trim();

    const [{ data: favorites, error }, { data: gallery }] = await Promise.all([
      supabase
        .from('Gallery_Favorites')
        .select('Media_ID')
        .eq('Gallery_ID', galleryId)
        .eq('Client_Email', cleanEmail),
      supabase
        .from('Galleries')
        .select('User_ID')
        .eq('Gallery_ID', galleryId)
        .maybeSingle(),
    ]);

    if (error) throw error;

    const mediaIds = (favorites || []).map((f) => f.Media_ID);
    let proofingMeta: {
      lists: Record<string, number[]>;
      notes: Record<string, string>;
      locked: boolean;
      submittedAt: string | null;
      submittedListName: string | null;
      maxSelections: number;
    } = {
      lists: { Favorites: mediaIds },
      notes: {},
      locked: false,
      submittedAt: null,
      submittedListName: null,
      maxSelections: 0,
    };

    if (gallery?.User_ID) {
      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Email_Settings')
        .eq('user_id', gallery.User_ID)
        .maybeSingle();
      const meta = parseEmailSettingsJson(cfg?.Email_Settings);
      const { clientState, maxSelections } = getProofingClientState(
        meta,
        galleryId,
        cleanEmail
      );
      const lists =
        clientState.lists && typeof clientState.lists === 'object'
          ? { Favorites: mediaIds, ...clientState.lists }
          : { Favorites: mediaIds };
      lists.Favorites = mediaIds;
      proofingMeta = {
        lists,
        notes: clientState.notes && typeof clientState.notes === 'object' ? clientState.notes : {},
        locked: Boolean(clientState.locked),
        submittedAt: clientState.submittedAt || null,
        submittedListName: clientState.submittedListName || null,
        maxSelections,
      };
    }

    return NextResponse.json({ success: true, data: mediaIds, proofingMeta });
  } catch (err: any) {
    console.error('Error fetching favorites:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// POST: Toggle favorite, create named list, save per-photo note, or lock final proofing submission
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { galleryId, mediaId, email, action, listName, note } = body;

    if (!galleryId || !email) {
      return NextResponse.json({ success: false, error: 'Missing required parameters' }, { status: 400 });
    }

    const supabase = getServiceClient();
    const cleanEmail = email.toLowerCase().trim();
    const galKey = String(galleryId);

    const { data: gallery } = await supabase
      .from('Galleries')
      .select('Gallery_ID, User_ID, Title')
      .eq('Gallery_ID', galleryId)
      .maybeSingle();

    if (!gallery) {
      return NextResponse.json({ success: false, error: 'Gallery not found' }, { status: 404 });
    }

    const { data: cfg } = await supabase
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', gallery.User_ID)
      .maybeSingle();

    const meta = parseEmailSettingsJson(cfg?.Email_Settings);
    const { clientState, maxSelections } = getProofingClientState(meta, galleryId, cleanEmail);

    if (clientState.locked && action !== 'submit_selection') {
      return NextResponse.json(
        {
          success: false,
          locked: true,
          error: 'Your proofing selection has been submitted and locked. Ask your studio to unlock if changes are needed.',
        },
        { status: 400 }
      );
    }

    // 1) Create a named list (e.g. "Album Picks", "Print Enlargements")
    if (action === 'create_list') {
      const targetList = String(listName || '').trim().slice(0, 60);
      if (!targetList) {
        return NextResponse.json({ success: false, error: 'List name is required' }, { status: 400 });
      }
      await mergeAppConfigEmailMeta(supabase, gallery.User_ID, (curr) => {
        const gp = curr._gallery_proofing && typeof curr._gallery_proofing === 'object' ? { ...curr._gallery_proofing } : {};
        const gb = gp[galKey] && typeof gp[galKey] === 'object' ? { ...gp[galKey] } : {};
        const clients = gb.clients && typeof gb.clients === 'object' ? { ...gb.clients } : {};
        const prev = clients[cleanEmail] || {};
        const lists = prev.lists && typeof prev.lists === 'object' ? { ...prev.lists } : {};
        if (!Array.isArray(lists[targetList])) {
          lists[targetList] = [];
        }
        clients[cleanEmail] = { ...prev, lists };
        gb.clients = clients;
        gp[galKey] = gb;
        return { ...curr, _gallery_proofing: gp };
      });
      return NextResponse.json({ success: true, action: 'list_created', listName: targetList });
    }

    // 2) Toggle item inside a custom named list (without touching Favorites unless Favorites)
    if (action === 'toggle_list_item' && listName && listName !== 'Favorites' && mediaId) {
      const targetList = String(listName).trim().slice(0, 60);
      let added = false;
      await mergeAppConfigEmailMeta(supabase, gallery.User_ID, (curr) => {
        const gp = curr._gallery_proofing && typeof curr._gallery_proofing === 'object' ? { ...curr._gallery_proofing } : {};
        const gb = gp[galKey] && typeof gp[galKey] === 'object' ? { ...gp[galKey] } : {};
        const clients = gb.clients && typeof gb.clients === 'object' ? { ...gb.clients } : {};
        const prev = clients[cleanEmail] || {};
        const lists = prev.lists && typeof prev.lists === 'object' ? { ...prev.lists } : {};
        const items: number[] = Array.isArray(lists[targetList]) ? [...lists[targetList]] : [];
        const numId = Number(mediaId);
        if (items.includes(numId)) {
          lists[targetList] = items.filter((x) => x !== numId);
          added = false;
        } else {
          if (maxSelections > 0 && items.length >= maxSelections) {
            throw new Error(`LIMIT_REACHED:${maxSelections}`);
          }
          items.push(numId);
          lists[targetList] = items;
          added = true;
        }
        clients[cleanEmail] = { ...prev, lists };
        gb.clients = clients;
        gp[galKey] = gb;
        return { ...curr, _gallery_proofing: gp };
      });
      return NextResponse.json({ success: true, action: added ? 'added' : 'removed', listName: targetList });
    }

    // 3) Save per-photo client comment
    if (action === 'set_note' && mediaId) {
      const cleanNote = String(note || '').trim().slice(0, 500);
      await mergeAppConfigEmailMeta(supabase, gallery.User_ID, (curr) => {
        const gp = curr._gallery_proofing && typeof curr._gallery_proofing === 'object' ? { ...curr._gallery_proofing } : {};
        const gb = gp[galKey] && typeof gp[galKey] === 'object' ? { ...gp[galKey] } : {};
        const clients = gb.clients && typeof gb.clients === 'object' ? { ...gb.clients } : {};
        const prev = clients[cleanEmail] || {};
        const notes = prev.notes && typeof prev.notes === 'object' ? { ...prev.notes } : {};
        if (cleanNote) {
          notes[String(mediaId)] = cleanNote;
        } else {
          delete notes[String(mediaId)];
        }
        clients[cleanEmail] = { ...prev, notes };
        gb.clients = clients;
        gp[galKey] = gb;
        return { ...curr, _gallery_proofing: gp };
      });
      return NextResponse.json({ success: true, action: 'note_saved' });
    }

    // 4) Submit & lock final selection + notify photographer
    if (action === 'submit_selection') {
      const targetListName = String(listName || 'Favorites').trim();
      const { data: favs } = await supabase
        .from('Gallery_Favorites')
        .select('Media_ID')
        .eq('Gallery_ID', galleryId)
        .eq('Client_Email', cleanEmail);
      const count =
        targetListName === 'Favorites'
          ? (favs || []).length
          : Array.isArray(clientState.lists?.[targetListName])
          ? clientState.lists![targetListName].length
          : (favs || []).length;

      const submittedAt = new Date().toISOString();
      await mergeAppConfigEmailMeta(supabase, gallery.User_ID, (curr) => {
        const gp = curr._gallery_proofing && typeof curr._gallery_proofing === 'object' ? { ...curr._gallery_proofing } : {};
        const gb = gp[galKey] && typeof gp[galKey] === 'object' ? { ...gp[galKey] } : {};
        const clients = gb.clients && typeof gb.clients === 'object' ? { ...gb.clients } : {};
        const prev = clients[cleanEmail] || {};
        clients[cleanEmail] = {
          ...prev,
          locked: true,
          submittedAt,
          submittedListName: targetListName,
        };
        gb.clients = clients;
        gp[galKey] = gb;
        return { ...curr, _gallery_proofing: gp };
      });

      try {
        await supabase.from('Notifications').insert({
          user_id: gallery.User_ID,
          Title: `Proofing Submitted: ${gallery.Title || 'Gallery'}`,
          Message: `${cleanEmail} finalized "${targetListName}" with ${count} photo${count === 1 ? '' : 's'}.`,
          Link: `/dashboard/galleries/${gallery.Gallery_ID}`,
          Is_Read: false,
        });
      } catch {
        // Non-blocking notification
      }

      return NextResponse.json({ success: true, action: 'submitted', submittedAt, count });
    }

    // 5) Default: toggle primary Favorites (synced to Gallery_Favorites)
    if (!mediaId) {
      return NextResponse.json({ success: false, error: 'Missing mediaId' }, { status: 400 });
    }

    const { data: existing, error: findError } = await supabase
      .from('Gallery_Favorites')
      .select('Favorite_ID')
      .eq('Gallery_ID', galleryId)
      .eq('Media_ID', mediaId)
      .eq('Client_Email', cleanEmail)
      .maybeSingle();

    if (findError) throw findError;

    if (existing) {
      const { error: deleteError } = await supabase
        .from('Gallery_Favorites')
        .delete()
        .eq('Favorite_ID', existing.Favorite_ID);

      if (deleteError) throw deleteError;
      return NextResponse.json({ success: true, action: 'removed' });
    } else {
      if (maxSelections > 0) {
        const { count } = await supabase
          .from('Gallery_Favorites')
          .select('Favorite_ID', { count: 'exact', head: true })
          .eq('Gallery_ID', galleryId)
          .eq('Client_Email', cleanEmail);
        if ((count || 0) >= maxSelections) {
          return NextResponse.json(
            {
              success: false,
              limitReached: true,
              error: `Maximum of ${maxSelections} proofing selection${maxSelections === 1 ? '' : 's'} reached.`,
            },
            { status: 400 }
          );
        }
      }

      const { error: insertError } = await supabase.from('Gallery_Favorites').insert({
        Gallery_ID: galleryId,
        Media_ID: mediaId,
        Client_Email: cleanEmail,
      });

      if (insertError) throw insertError;
      return NextResponse.json({ success: true, action: 'added' });
    }
  } catch (err: any) {
    if (String(err?.message || '').startsWith('LIMIT_REACHED:')) {
      const cap = err.message.split(':')[1];
      return NextResponse.json(
        { success: false, limitReached: true, error: `Maximum of ${cap} selections reached for this list.` },
        { status: 400 }
      );
    }
    console.error('Error toggling favorite:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
