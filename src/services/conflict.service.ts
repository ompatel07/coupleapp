import { supabase } from '@/lib/supabase';
import { notificationsService } from './notifications.service';

export const conflictService = {

    // Partner A raises a conflict
    raiseConflict: async (title: string, raisedByPov: string) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        const { data: couple } = await supabase
            .from('couples')
            .select('id, partner1_id, partner2_id')
            .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
            .maybeSingle();
        if (!couple) throw new Error('Not paired');

        const { data, error } = await supabase
            .from('conflicts')
            .insert({
                couple_id: couple.id,
                raised_by: user.id,
                title,
                raiser_pov: raisedByPov,
                status: 'waiting_partner',
            })
            .select()
            .single();

        if (error) throw error;

        try {
          const partnerId = couple.partner1_id === user.id ? couple.partner2_id : couple.partner1_id;
          notificationsService.send(
            partnerId, couple.id,
            'conflict',
            '⚠️ Your Partner Needs to Talk',
            `${(user as any).user_metadata?.name || 'Your partner'} raised a conflict. Please share your side.`,
            '/conflict'
          );
        } catch(e) {}

        return data;
    },

    // Partner B submits their POV
    submitPartnerPov: async (conflictId: string, pov: string) => {
        const { error } = await supabase
            .from('conflicts')
            .update({
                partner_pov: pov,
                status: 'analysing',
                updated_at: new Date().toISOString(),
            })
            .eq('id', conflictId);
        if (error) throw error;
    },

    // Get active conflict for couple
    getActiveConflict: async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return null;

        const { data: couple } = await supabase
            .from('couples')
            .select('id')
            .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
            .maybeSingle();
        if (!couple) return null;

        const { data } = await supabase
            .from('conflicts')
            .select('*')
            .eq('couple_id', couple.id)
            .not('status', 'in', '("resolved","escalated")')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        return data;
    },

    // Save AI analysis to the conflict row
    saveAnalysis: async (conflictId: string, analysis: any, questions: any[]) => {
        const { error } = await supabase
            .from('conflicts')
            .update({
                ai_analysis: analysis,
                ai_questions: questions,
                status: 'partner_submitted',
                updated_at: new Date().toISOString(),
            })
            .eq('id', conflictId);
        if (error) throw error;
    },

    // Save interrogation answers
    saveAnswers: async (
        conflictId: string,
        role: 'raiser' | 'partner',
        answers: { question: string; answer: string }[]
    ) => {
        const field = role === 'raiser' ? 'raiser_answers' : 'partner_answers';
        const { error } = await supabase
            .from('conflicts')
            .update({
                [field]: answers,
                updated_at: new Date().toISOString(),
            })
            .eq('id', conflictId);
        if (error) throw error;
    },

    // Mark resolved or escalated
    resolveConflict: async (conflictId: string, status: 'resolved' | 'escalated') => {
        const { error } = await supabase
            .from('conflicts')
            .update({ status, updated_at: new Date().toISOString() })
            .eq('id', conflictId);
        if (error) throw error;
    },

    // Get conflict history
    getConflictHistory: async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return [];

        const { data: couple } = await supabase
            .from('couples')
            .select('id')
            .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
            .maybeSingle();
        if (!couple) return [];

        const { data } = await supabase
            .from('conflicts')
            .select('*')
            .eq('couple_id', couple.id)
            .in('status', ['resolved', 'escalated'])
            .order('created_at', { ascending: false })
            .limit(20);

        return data || [];
    },
};
