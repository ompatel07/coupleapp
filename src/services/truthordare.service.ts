import { supabase } from '@/lib/supabase';
import { notificationsService } from './notifications.service';

const getAuthHeaders = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${session?.access_token ?? ''}`,
  };
};

export const truthOrDareService = {

  generatePrompt: async (
    type: 'truth' | 'dare',
    intensity: 'normal' | 'spicy',
    userName: string,
    partnerName: string,
    previousPrompts: string[],
    togetherness: string
  ) => {
    const res = await fetch('/api/ai/truth-or-dare', {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({ type, intensity, userName, partnerName, previousPrompts, togetherness }),
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    return data as { prompt: string, isFallback?: boolean };
  },

  createSession: async (
    type: 'truth' | 'dare',
    intensity: 'normal' | 'spicy',
    prompt: string,
    togetherness?: string
  ) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    const { data: couple } = await supabase
      .from('couples')
      .select('id, partner1_id, partner2_id')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle();
    if (!couple) throw new Error('Not paired');
    const { data, error } = await supabase
      .from('truth_or_dare_sessions')
      .insert({ couple_id: couple.id, initiated_by: user.id, type, intensity, prompt, status: 'pending', togetherness: togetherness ?? 'together' })
      .select().single();
    if (error) throw error;
    
    // Notify partner directly — fire and forget
    try {
      const partnerId = couple.partner1_id === user.id
        ? couple.partner2_id
        : couple.partner1_id;
      const userName = user.user_metadata?.name || 'Your partner';
      await supabase.from('notifications').insert({
        couple_id: couple.id,
        recipient_id: partnerId,
        type: 'truth_or_dare',
        title: `🎲 ${type === 'truth' ? 'Truth' : 'Dare'} Challenge!`,
        message: `${userName} challenged you to a ${type}! Open the app to respond.`,
        link: '/truth-or-dare',
      });
    } catch (e) { /* never throw */ }
    
    return data;
  },

  getActiveSession: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle();
    if (!couple) return null;
    const { data } = await supabase
      .from('truth_or_dare_sessions')
      .select('*')
      .eq('couple_id', couple.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    return data;
  },

  submitResponse: async (sessionId: string, response: string, role: 'initiator' | 'partner') => {
    const field = role === 'initiator' ? 'initiator_response' : 'partner_response';
    const { error } = await supabase
      .from('truth_or_dare_sessions')
      .update({ [field]: response })
      .eq('id', sessionId);
    if (error) throw error;
  },

  markMyCompletion: async (sessionId: string, role: 'initiator' | 'partner') => {
    const field = role === 'initiator' ? 'initiator_completed' : 'partner_completed';
    const timeField = role === 'initiator' ? 'initiator_completed_at' : 'partner_completed_at';
    
    // First mark this person's completion
    await supabase
      .from('truth_or_dare_sessions')
      .update({ 
        [field]: true, 
        [timeField]: new Date().toISOString() 
      })
      .eq('id', sessionId);

    // Re-fetch fresh to check if both completed
    const { data: fresh } = await supabase
      .from('truth_or_dare_sessions')
      .select('initiator_completed, partner_completed')
      .eq('id', sessionId)
      .single();

    const bothDone = fresh?.initiator_completed && fresh?.partner_completed;
    
    if (bothDone) {
      await supabase
        .from('truth_or_dare_sessions')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', sessionId);
    } else {
      // Not both done — notify partner
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: sessionData } = await supabase.from('truth_or_dare_sessions').select('couple_id').eq('id', sessionId).single();
        if (sessionData) {
          const { data: couple } = await supabase.from('couples').select('id, partner1_id, partner2_id').eq('id', sessionData.couple_id).single();
          if (couple) {
            try {
              const isPartner1 = couple.partner1_id === user.id;
              const partnerId = isPartner1 ? couple.partner2_id : couple.partner1_id;
              const userName = user.user_metadata?.name || 'Your partner';
              await supabase.from('notifications').insert({
                couple_id: couple.id,
                recipient_id: partnerId,
                type: 'tod_completion',
                title: '✅ Your Turn to Confirm!',
                message: `${userName} completed their part — tap to confirm yours!`,
                link: '/truth-or-dare',
              });
            } catch (e) { /* never throw */ }
          }
        }
      }
    }

    return { bothDone };
  },

  skipSession: async (sessionId: string) => {
    const { error } = await supabase
      .from('truth_or_dare_sessions')
      .update({ status: 'skipped' })
      .eq('id', sessionId);
    if (error) throw error;
  },

  getHistory: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle();
    if (!couple) return [];
    const { data } = await supabase
      .from('truth_or_dare_sessions')
      .select('*')
      .eq('couple_id', couple.id)
      .order('created_at', { ascending: false })
      .limit(50);
    return data || [];
  },
};
