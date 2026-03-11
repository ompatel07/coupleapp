import { supabase } from '@/lib/supabase';
import { authService } from './auth.service';
import { notificationsService } from './notifications.service';

export const moodService = {
  logMood: async (moodValue: number, note?: string) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) throw new Error(
      'Please pair with a partner first.'
    )

    const today = new Date().toISOString().split('T')[0]

    // Map 5 UI scores to 4 DB values
    // Encode original score in note prefix so we 
    // can restore it on read
    const dbMoodMap: Record<number, string> = {
      1: 'stressed',
      2: 'sad',
      3: 'okay',
      4: 'happy',
      5: 'happy',
    }
    const dbMood = dbMoodMap[moodValue] ?? 'okay'

    // Store original score as prefix in note
    // Format: "__score:5__|User note here"
    const encodedNote = note
      ? `__score:${moodValue}__|${note}`
      : `__score:${moodValue}__`

    const { error } = await supabase
      .from('moods')
      .upsert({
        user_id: user.id,
        couple_id: couple.id,
        mood: dbMood,
        note: encodedNote,
        logged_date: today,
      }, {
        onConflict: 'user_id,logged_date',
        ignoreDuplicates: false,
      })

    if (error) {
      console.error('Mood log error:', error)
      throw new Error('Failed to save mood: ' + error.message)
    }

    // Update relationship score (non-fatal)
    try {
      const { data: recentMoods } = await supabase
        .from('moods')
        .select('note')
        .eq('couple_id', couple.id)
        .limit(10)

      const vals = (recentMoods || []).map((m: any) => {
        const match = m.note?.match(/__score:(\d+)__/)
        return match ? parseInt(match[1]) : 3
      })

      const avg = vals.length > 0
        ? vals.reduce((a: number, b: number) => a + b, 0)
        / vals.length
        : 3

      const { data: recentAnswers } = await supabase
        .from('daily_answers')
        .select('id')
        .eq('couple_id', couple.id)
        .limit(10);

      const { data: recentChallenges } = await supabase
        .from('challenge_progress')
        .select('id')
        .eq('couple_id', couple.id)
        .limit(5);

      const baseScore = Math.round((avg / 5) * 80);
      const activityBonus = Math.min(20, (recentAnswers?.length || 0) * 2 + (recentChallenges?.length || 0) * 4);
      const totalScore = Math.min(100, baseScore + activityBonus);

      const communication = Math.min(100, Math.round(((recentAnswers?.length || 0) / 10) * 100) || totalScore);
      const fun = Math.min(100, Math.round(((recentChallenges?.length || 0) / 5) * 100) || totalScore);

      await supabase
        .from('relationship_scores')
        .upsert({
          couple_id: couple.id,
          score: totalScore,
          communication: communication,
          fun: fun,
          romance: totalScore,
          support: totalScore,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'couple_id' })
    } catch (e) {
      console.warn('Score update non-fatal:', e)
    }

    // Notify partner of mood update — fire and forget, never throws
    try {
      const { data: coupleData } = await supabase
        .from('couples')
        .select('id, partner1_id, partner2_id')
        .eq('id', couple.id)
        .single();
      const isP1 = coupleData?.partner1_id === user.id;
      const partnerId = isP1 ? coupleData?.partner2_id : coupleData?.partner1_id;
      const moodLabels: Record<number, string> = {
        1: 'stressed 😰',
        2: 'sad 😢',
        3: 'okay 😐',
        4: 'happy 😊',
        5: 'loved 🥰',
      };
      const moodLabel = moodLabels[moodValue] || 'in a mood';
      const userName = (user as any).user_metadata?.name || 'Your partner';
      if (partnerId) {
        await supabase.from('notifications').insert({
          couple_id: couple.id,
          recipient_id: partnerId,
          type: 'mood_update',
          title: '💭 Mood Update',
          message: `${userName} is feeling ${moodLabel} today`,
          link: '/mood',
        });
      }
    } catch (e) { /* never throw — mood logging must always succeed */ }
  },

  getMoodHistory: async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(
        `partner1_id.eq.${user.id},` +
        `partner2_id.eq.${user.id}`
      )
      .maybeSingle()

    if (!couple) return { history: [], partnerHistory: [] }

    const { data, error } = await supabase
      .from('moods')
      .select('*')
      .eq('couple_id', couple.id)
      .order('created_at', { ascending: false })
      .limit(60)

    if (error) throw error
    if (!data) return { history: [], partnerHistory: [] }

    const parseEntry = (d: any) => {
      // Extract original score from note prefix
      const scoreMatch = d.note?.match(/__score:(\d+)__/)
      const originalScore = scoreMatch
        ? parseInt(scoreMatch[1]) : null

      // Extract clean note (remove prefix)
      const cleanNote = d.note
        ? d.note.replace(/__score:\d+__\|?/, '').trim()
        : null

      // textToMood fallback if no encoded score
      const moodTextMap: Record<string, number> = {
        stressed: 1, sad: 2, okay: 3, happy: 4
      }
      const fallbackScore = moodTextMap[d.mood] ?? 3
      const finalScore = originalScore ?? fallbackScore

      return {
        id: d.id,
        userId: d.user_id,
        moodValue: finalScore,
        moodText: d.mood,
        date: d.created_at,
        loggedAt: d.created_at,
        note: cleanNote || null,
      }
    }

    const parsedData = data.map(parseEntry)
    const me = parsedData.filter(
      (d: any) => d.userId === user.id
    )
    const partner = parsedData.filter(
      (d: any) => d.userId !== user.id
    )

    return { history: me, partnerHistory: partner }
  },
};
