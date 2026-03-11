import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { truthOrDareService } from '@/services/truthordare.service';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';

export const useTruthOrDare = () => {
  const queryClient = useQueryClient();
  const coupleId = useAuthStore(state => state.coupleId);
  const partnerName = useAuthStore(state => state.user?.partner?.name || 'Your partner');

  const activeSessionQuery = useQuery({
    queryKey: ['tod', 'active'],
    queryFn: truthOrDareService.getActiveSession,
    refetchInterval: 15000,
  });

  const historyQuery = useQuery({
    queryKey: ['tod', 'history'],
    queryFn: truthOrDareService.getHistory,
  });

  // Realtime — unique channel name 'tod-realtime'
  useEffect(() => {
    if (!coupleId) return;
    const channel = supabase
      .channel('tod-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'truth_or_dare_sessions',
        filter: `couple_id=eq.${coupleId}`,
      }, (payload) => {
        queryClient.invalidateQueries({ queryKey: ['tod'] });
        if (payload.eventType === 'INSERT') {
          // const newSession = payload.new as any;
          toast('🎲 Truth or Dare!', {
            description: 'A new challenge is waiting for you!',
            duration: 6000,
            action: {
              label: 'Play →',
              onClick: () => window.location.href = '/truth-or-dare',
            },
          });
        }
        if (payload.eventType === 'UPDATE') {
          const newRow = payload.new as any;
          const oldRow = payload.old as any;
          // Partner marked their completion
          if (newRow?.partner_completed && !oldRow?.partner_completed) {
            toast.success(`✓ ${partnerName} completed their part!`, { duration: 5000 });
          }
          if (newRow?.initiator_completed && !oldRow?.initiator_completed) {
            toast.success(`✓ ${partnerName} completed their part!`, { duration: 5000 });
          }
          // Both done
          if (newRow?.status === 'completed' && oldRow?.status !== 'completed') {
            toast.success('🎉 Round complete! Check the results!', { duration: 6000 });
          }
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [coupleId, queryClient, partnerName]);

  const createSessionMutation = useMutation({
    mutationFn: ({ type, intensity, prompt, togetherness }: {
      type: 'truth' | 'dare';
      intensity: 'normal' | 'spicy';
      prompt: string;
      togetherness?: string;
    }) => truthOrDareService.createSession(type, intensity, prompt, togetherness),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tod'] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const submitResponseMutation = useMutation({
    mutationFn: ({ sessionId, response, role }: {
      sessionId: string;
      response: string;
      role: 'initiator' | 'partner';
    }) => truthOrDareService.submitResponse(sessionId, response, role),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tod'] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const markCompletionMutation = useMutation({
    mutationFn: ({ sessionId, role }: { sessionId: string; role: 'initiator' | 'partner' }) =>
      truthOrDareService.markMyCompletion(sessionId, role),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['tod'] });
      if (data.bothDone) {
        toast.success('🎉 You both completed it! Amazing!');
      } else {
        toast.success('✓ Marked! Waiting for your partner...');
      }
    },
  });

  const skipMutation = useMutation({
    mutationFn: (sessionId: string) => truthOrDareService.skipSession(sessionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tod'] }),
  });

  return {
    activeSessionQuery,
    historyQuery,
    createSessionMutation,
    submitResponseMutation,
    markCompletionMutation,
    skipMutation,
  };
};
