import { supabase } from '@/lib/supabase';

export const questionsService = {

  getDailyQuestion: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data: couple } = await supabase
      .from('couples')
      .select('id, partner1_id, partner2_id')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle();

    if (!couple) throw new Error('Not paired');

    // Get question by day-of-year index
    const dayOfYear = Math.floor(
      (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
    );

    const { data: questions } = await supabase
      .from('daily_questions')
      .select('*')
      .eq('active', true)
      .order('created_at', { ascending: true });

    if (!questions || questions.length === 0) throw new Error('No questions available');

    const question = questions[dayOfYear % questions.length];

    // Get today's answers for this couple and question
    const todayStr = new Date().toISOString().split('T')[0];

    // Get answers on this exact question ID for this couple ID
    // We fetch all matching, we'll extract ours and theirs, independent of submission date 
    // to strictly enforce pairing lock without leaking across days if a question rotates
    const { data: answers } = await supabase
      .from('answers')
      .select('*')
      .eq('question_id', question.id)
      .eq('couple_id', couple.id);

    const myAnswer = answers?.find(a => a.user_id === user.id) || null;
    const partnerAnswer = answers?.find(a => a.user_id !== user.id) || null;

    return {
      question: {
        id: question.id,
        question: question.question,
        category: question.category,
      },
      answers: [
        ...(myAnswer ? [{ userId: user.id, answer: myAnswer.answer, submittedAt: myAnswer.created_at || new Date().toISOString() }] : []),
        ...(partnerAnswer ? [{ userId: partnerAnswer.user_id, answer: partnerAnswer.answer, submittedAt: partnerAnswer.created_at || new Date().toISOString() }] : []),
      ],
      myAnswer: myAnswer ? { userId: user.id, answer: myAnswer.answer, submittedAt: myAnswer.created_at || new Date().toISOString() } : null,
      partnerAnswer: partnerAnswer ? { userId: partnerAnswer.user_id, answer: partnerAnswer.answer, submittedAt: partnerAnswer.created_at || new Date().toISOString() } : null,
      coupleId: couple.id,
    };
  },

  submitAnswer: async (questionId: string, answer: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle();

    if (!couple) throw new Error('Not paired');

    const { error } = await supabase
      .from('answers')
      .upsert(
        {
          question_id: questionId,
          user_id: user.id,
          couple_id: couple.id,
          answer: answer.trim(),
        },
        { onConflict: 'question_id,user_id' }
      );

    if (error) throw error;

    return { success: true };
  },

  getQuestionHistory: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data: couple } = await supabase
      .from('couples')
      .select('id')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle();

    if (!couple) return [];

    const { data } = await supabase
      .from('answers')
      .select(`
        *,
        daily_questions(id, question, category)
      `)
      .eq('couple_id', couple.id)
      .order('created_at', { ascending: false })
      .limit(50);

    return data || [];
  },
};
