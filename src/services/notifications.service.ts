import { supabase } from '@/lib/supabase';

export const notificationsService = {

  send: async (
    recipientId: string,
    coupleId: string,
    type: string,
    title: string,
    message: string,
    link: string
  ) => {
    try {
      await supabase.from('notifications').insert({
        recipient_id: recipientId,
        couple_id: coupleId,
        type, title, message, link,
      });
    } catch (e) {
      console.error('Notification send failed:', e);
      // Never throw — notifications must never break main feature
    }
  },

  getMyNotifications: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('recipient_id', user.id)
      .order('created_at', { ascending: false })
      .limit(25);
    return data || [];
  },

  markRead: async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  },

  markAllRead: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', user.id)
      .eq('is_read', false);
  },
};
