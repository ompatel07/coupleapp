import { supabase } from '@/lib/supabase';
import { notificationsService } from './notifications.service';

export const challengeService = {

  getChallenges: async () => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    const { data: challenges } = await supabase
      .from('challenges')
      .select('*')
      .eq('active', true)

    if (!couple) {
      return (challenges || []).map((c: any) => ({
        id: c.id,
        name: c.title,
        description: c.description,
        duration: c.duration_days,
        difficulty: c.level,
        category: c.category || 'Connection',
        status: undefined,
        progress: null,
        isMyTurn: false,
      }))
    }

    const { data: progress } = await supabase
      .from('challenge_progress')
      .select('*')
      .eq('couple_id', couple.id)

    // Get couple partner info
    const { data: coupleData } = await supabase
      .from('couples')
      .select('partner1_id, partner2_id')
      .eq('id', couple.id)
      .single()

    const partnerId = coupleData?.partner1_id === user.id
      ? coupleData?.partner2_id
      : coupleData?.partner1_id

    return (challenges || []).map((c: any) => {
      const prog = progress?.find(
        (p: any) => p.challenge_id === c.id
      )

      // Determine if current user has approved today's day
      const isPartner1 = coupleData?.partner1_id === user.id
      const iApproved = prog
        ? Boolean(isPartner1
          ? prog.user_approved
          : prog.partner_approved)
        : false
      const partnerApproved = prog
        ? Boolean(isPartner1
          ? prog.partner_approved
          : prog.user_approved)
        : false

      return {
        id: c.id,
        name: c.title,
        description: c.description,
        duration: c.duration_days,
        difficulty: c.level,
        category: c.category || 'Connection',
        status: prog?.completed
          ? 'completed'
          : prog
            ? 'active'
            : undefined,
        progress: prog || null,
        iApproved,
        partnerApproved,
        partnerId,
        coupleId: couple.id,
        isPartner1,
      }
    })
  },

  startChallenge: async (challengeId: string) => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) throw new Error('Not paired')

    // Check if there's already an active challenge
    const { data: existing } = await supabase
      .from('challenge_progress')
      .select('id, completed, challenge_id')
      .eq('couple_id', couple.id)
      .eq('completed', false)
      .maybeSingle()

    if (existing && existing.challenge_id !== challengeId) {
      throw new Error(
        'Finish your current challenge before starting a new one!'
      )
    }

    if (existing && existing.challenge_id === challengeId) {
      return // Already started this one
    }

    const { error } = await supabase
      .from('challenge_progress')
      .upsert({
        challenge_id: challengeId,
        couple_id: couple.id,
        current_day: 0,
        completed: false,
        user_approved: false,
        partner_approved: false,
        day_unlocked_at: new Date().toISOString(),
        missed_days: 0,
        last_activity: new Date().toISOString(),
      }, { onConflict: 'couple_id,challenge_id' })

    if (error) throw error

    // Notify partner — fire and forget
    try {
      const { data: coupleWithPartners } = await supabase
        .from('couples')
        .select('id, partner1_id, partner2_id')
        .eq('id', couple.id)
        .single();
      const partnerId = coupleWithPartners?.partner1_id === user.id
        ? coupleWithPartners?.partner2_id
        : coupleWithPartners?.partner1_id;
      const userName = (user as any).user_metadata?.name || 'Your partner';
      if (partnerId) {
        await supabase.from('notifications').insert({
          couple_id: couple.id,
          recipient_id: partnerId,
          type: 'challenge_started',
          title: '🚀 New Challenge Started!',
          message: `${userName} just started a new challenge. Join them and tackle it together!`,
          link: '/challenges',
        });
      }
    } catch (e) { console.error('Challenge start notif error:', e); }
  },

  approveDay: async (challengeId: string) => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id, partner1_id, partner2_id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) throw new Error('Not paired')

    const isPartner1 = couple.partner1_id === user.id
    const approvalField = isPartner1
      ? 'user_approved'
      : 'partner_approved'

    // Mark my approval
    const { data: prog, error: updateError } = await supabase
      .from('challenge_progress')
      .update({
        [approvalField]: true,
        last_activity: new Date().toISOString(),
      })
      .eq('challenge_id', challengeId)
      .eq('couple_id', couple.id)
      .select()
      .maybeSingle()

    if (updateError) {
      console.error('approveDay update error:', updateError)
      throw new Error(
        'Failed to approve: ' + updateError.message
      )
    }
    if (!prog) {
      throw new Error(
        'Challenge not found. Try refreshing the page.'
      )
    }

    // Re-fetch FRESH row to get accurate approval state
    const { data: freshProg } = await supabase
      .from('challenge_progress')
      .select('*')
      .eq('challenge_id', challengeId)
      .eq('couple_id', couple.id)
      .single();

    const bothApproved = Boolean(freshProg?.user_approved) && Boolean(freshProg?.partner_approved);

    if (bothApproved) {
      // Get challenge duration
      const { data: challenge } = await supabase
        .from('challenges')
        .select('duration_days')
        .eq('id', challengeId)
        .single()

      const nextDay = (freshProg?.current_day ?? 0) + 1
      const isComplete = nextDay >=
        (challenge?.duration_days || 999)

      await supabase
        .from('challenge_progress')
        .update({
          current_day: nextDay,
          completed: isComplete,
          user_approved: false,   // Reset for next day
          partner_approved: false,
          day_unlocked_at: new Date().toISOString(),
          last_activity: new Date().toISOString(),
        })
        .eq('challenge_id', challengeId)
        .eq('couple_id', couple.id)
    }

    // Notify both partners: day complete or approval needed
    try {
      const { data: coupleWithPartners } = await supabase
        .from('couples')
        .select('id, partner1_id, partner2_id')
        .eq('id', couple.id)
        .single();
      const isP1 = coupleWithPartners?.partner1_id === user.id;
      const partnerId = isP1
        ? coupleWithPartners?.partner2_id
        : coupleWithPartners?.partner1_id;
      const userName = (user as any).user_metadata?.name || 'Your partner';
      if (partnerId) {
        if (!bothApproved) {
          await supabase.from('notifications').insert({
            couple_id: couple.id,
            recipient_id: partnerId,
            type: 'challenge_approval',
            title: '🏆 Challenge Day Needs Your Approval',
            message: `${userName} completed today's challenge — tap to confirm your part!`,
            link: '/challenges',
          });
        } else {
          await supabase.from('notifications').insert({
            couple_id: couple.id,
            recipient_id: partnerId,
            type: 'challenge_day_complete',
            title: '🎉 Day Complete!',
            message: `You both completed today's challenge! Next day is now unlocked 🔓`,
            link: '/challenges',
          });
        }
      }
    } catch (e) { console.error('Challenge approve notif error:', e); }

    return { bothApproved, progress: freshProg }
  },

  checkMissedDays: async (challengeId: string) => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) return null

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) return null

    const { data: prog } = await supabase
      .from('challenge_progress')
      .select('*')
      .eq('challenge_id', challengeId)
      .eq('couple_id', couple.id)
      .maybeSingle()

    if (!prog || prog.completed) return null

    // Check if more than 36 hours have passed since
    // day was unlocked (give grace period)
    const unlocked = prog.day_unlocked_at
      ? new Date(prog.day_unlocked_at)
      : new Date(prog.last_activity || Date.now())
    const now = new Date()
    const hoursElapsed =
      (now.getTime() - unlocked.getTime()) / (1000 * 60 * 60)

    // If > 36 hours and day not completed by both
    const dayMissed = hoursElapsed > 36
      && (!prog.user_approved || !prog.partner_approved)

    return { dayMissed, hoursElapsed, progress: prog }
  },

  abandonChallenge: async (challengeId: string) => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) throw new Error('Not paired')

    const { error } = await supabase
      .from('challenge_progress')
      .delete()
      .eq('challenge_id', challengeId)
      .eq('couple_id', couple.id)

    if (error) throw error
  },
}
