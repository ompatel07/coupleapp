import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { questionsService } from '@/services/questions.service';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';

export const useDailyQuestion = () => {
  const queryClient = useQueryClient();
  const coupleId = useAuthStore(state => state.coupleId);

  const dailyQuestionQuery = useQuery({
    queryKey: ['question', 'daily'],
    queryFn: questionsService.getDailyQuestion,
    enabled: !!coupleId,
    staleTime: 0,
    refetchInterval: 30000,
  });

  // Realtime — when partner submits their answer, refetch immediately
  useEffect(() => {
    if (!coupleId) return;
    const channel = supabase
      .channel('questions-realtime-v2')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'answers',
        filter: `couple_id=eq.${coupleId}`,
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['question'] });
        toast('💕 Your partner just answered!', { duration: 4000 });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [coupleId, queryClient]);

  const submitAnswerMutation = useMutation({
    mutationFn: ({ questionId, answer }: { questionId: string; answer: string }) =>
      questionsService.submitAnswer(questionId, answer),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['question'] });
      toast.success('Answer submitted! 💕');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    dailyQuestionQuery,
    submitAnswerMutation,
  };
};

export const useQuestionHistory = () => {
  const coupleId = useAuthStore(state => state.coupleId);
  return useQuery({
    queryKey: ['question', 'history'],
    queryFn: questionsService.getQuestionHistory,
    enabled: !!coupleId,
  });
};
