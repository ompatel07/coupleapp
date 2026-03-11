import { supabase } from '@/lib/supabase';
import { notificationsService } from './notifications.service';

export const loveNotesService = {

  sendNote: async (content: string, revealDelayHours: number) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    const { data: couple } = await supabase
      .from('couples')
      .select('id, partner1_id, partner2_id')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle();
    if (!couple) throw new Error('Not paired');
    const revealAt = new Date(Date.now() + revealDelayHours * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from('love_notes')
      .insert({ couple_id: couple.id, sender_id: user.id, content, reveal_at: revealAt })
      .select().single();
    if (error) throw error;

    try {
      const partnerId = couple.partner1_id === user.id ? couple.partner2_id : couple.partner1_id;
      notificationsService.send(
        partnerId, couple.id, 'love_note',
        `💌 A Love Note Is On Its Way`,
        `${(user as any).user_metadata?.name || 'Your partner'} sent you a surprise. It will reveal soon...`,
        '/love-notes'
      );
    } catch(e) {}

    return data;
  },

  getNotes: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { sent: [], received: [], pending: [] };
    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle();
    if (!couple) return { sent: [], received: [], pending: [] };
    const { data } = await supabase
      .from('love_notes')
      .select('*')
      .eq('couple_id', couple.id)
      .order('created_at', { ascending: false });
    const notes = data || [];
    const now = new Date();
    const toReveal = (notes || []).filter(
      (n: any) => !n.is_revealed && n.reveal_at && new Date(n.reveal_at) <= now
    );

    if (toReveal.length > 0) {
      await Promise.all(
        toReveal.map((n: any) =>
          supabase
            .from('love_notes')
            .update({ is_revealed: true, revealed_at: now.toISOString() })
            .eq('id', n.id)
        )
      );
      // Update local array
      toReveal.forEach((n: any) => {
        n.is_revealed = true;
        n.revealed_at = now.toISOString();
      });
    }

    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Auto-delete notes revealed more than 24 hours ago
    const toDelete = (notes || []).filter(
      (n: any) =>
        n.is_revealed &&
        n.revealed_at &&
        new Date(n.revealed_at) < twentyFourHoursAgo
    );

    if (toDelete.length > 0) {
      await Promise.all(
        toDelete.map((n: any) =>
          supabase.from('love_notes').delete().eq('id', n.id)
        )
      );
    }

    // Split into categories — exclude deleted notes
    const remainingNotes = (notes || []).filter(
      (n: any) => !toDelete.find((d: any) => d.id === n.id)
    );

    const sent = remainingNotes.filter((n: any) => n.sender_id === user.id);

    const received = remainingNotes.filter(
      (n: any) =>
        n.sender_id !== user.id &&
        n.is_revealed
    );

    // Most recent received note first (replace old with new)
    received.sort(
      (a: any, b: any) =>
        new Date(b.revealed_at || b.created_at).getTime() -
        new Date(a.revealed_at || a.created_at).getTime()
    );

    const pending = remainingNotes.filter(
      (n: any) =>
        n.sender_id !== user.id &&
        !n.is_revealed
    );

    return { sent, received, pending };
  },

  deleteNote: async (noteId: string) => {
    const { error } = await supabase
      .from('love_notes')
      .delete()
      .eq('id', noteId);
    if (error) throw error;
  },
};
