import { supabase } from '@/lib/supabase';

const getCoupleAndUser = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data: couple } = await supabase
    .from('couples')
    .select('id, partner1_id, partner2_id')
    .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
    .maybeSingle();

  if (!couple) throw new Error('Not paired');

  const isPartner1 = couple.partner1_id === user.id;
  const partnerId = isPartner1 ? couple.partner2_id : couple.partner1_id;

  return { user, couple, isPartner1, partnerId };
};

export const bucketListService = {

  getItems: async () => {
    const { user, couple, isPartner1 } = await getCoupleAndUser();

    const { data, error } = await supabase
      .from('bucket_list_items')
      .select('*')
      .eq('couple_id', couple.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return (data || []).map((item: any) => ({
      ...item,
      isPartner1,
      myApproved: isPartner1 ? Boolean(item.user_approved) : Boolean(item.partner_approved),
      partnerApproved: isPartner1 ? Boolean(item.partner_approved) : Boolean(item.user_approved),
      coupleId: couple.id,
    }));
  },

  addItem: async (title: string, category: string, emoji: string) => {
    const { user, couple, partnerId } = await getCoupleAndUser();

    const { error } = await supabase
      .from('bucket_list_items')
      .insert({
        couple_id: couple.id,
        added_by: user.id,
        title,
        category,
        emoji,
        is_completed: false,
        user_approved: false,
        partner_approved: false,
      });

    if (error) throw error;

    // Notify partner — fire and forget
    try {
      const userName = user.user_metadata?.name || 'Your partner';
      await supabase.from('notifications').insert({
        couple_id: couple.id,
        recipient_id: partnerId,
        type: 'bucket_list_new',
        title: '🌟 New Dream Added',
        message: `${userName} added "${title}" to your bucket list!`,
        link: '/bucket-list',
      });
    } catch (e) { /* never throw */ }
  },

  approveItem: async (itemId: string) => {
    const { user, couple, isPartner1, partnerId } = await getCoupleAndUser();

    const approvalField = isPartner1 ? 'user_approved' : 'partner_approved';
    const timeField = isPartner1 ? 'user_approved_at' : 'partner_approved_at';

    const { data: updateData, error: updateError } = await supabase
      .from('bucket_list_items')
      .update({
        [approvalField]: true,
        [timeField]: new Date().toISOString(),
      })
      .eq('id', itemId)
      .select();

    if (updateError) throw updateError;
    if (!updateData || updateData.length === 0) {
      throw new Error('Item not found or no permission to update. Check RLS policies.');
    }

    // Re-fetch fresh row
    const { data: fresh, error: fetchError } = await supabase
      .from('bucket_list_items')
      .select('user_approved, partner_approved, title')
      .eq('id', itemId)
      .single();

    if (fetchError) throw fetchError;

    const bothApproved = Boolean(fresh?.user_approved) && Boolean(fresh?.partner_approved);

    if (bothApproved) {
      await supabase
        .from('bucket_list_items')
        .update({
          is_completed: true,
          completed_at: new Date().toISOString(),
          completed_by: user.id,
        })
        .eq('id', itemId);
    }

    // Notify partner
    const userName = user.user_metadata?.name || 'Your partner';
    try {
      await supabase.from('notifications').insert({
        couple_id: couple.id,
        recipient_id: partnerId,
        type: 'bucket_list_approval',
        title: bothApproved ? '🎉 Dream Achieved Together!' : '✅ Approve a Completed Dream',
        message: bothApproved
          ? `You both approved "${fresh?.title}" — it's complete! 🎉`
          : `${userName} marked "${fresh?.title}" as done — tap to confirm!`,
        link: '/bucket-list',
      });
    } catch (e) { /* never throw */ }

    return { bothApproved };
  },

  deleteItem: async (itemId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { error } = await supabase
      .from('bucket_list_items')
      .delete()
      .eq('id', itemId);
    // RLS handles authorization — no couple_id filter needed

    if (error) throw error;
  },
};
