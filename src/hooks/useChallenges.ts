import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { challengeService } from "@/services/challenges.service";
import { toast } from "sonner";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/auth.store";

export const useChallenges = () => {
  const queryClient = useQueryClient();
  const coupleId = useAuthStore(state => state.coupleId);

  const challengesQuery = useQuery({
    queryKey: ["challenges"],
    queryFn: challengeService.getChallenges,
    refetchInterval: 30000, // poll every 30s as backup
  });

  // Realtime subscription
  useEffect(() => {
    if (!coupleId) return;

    const channel = supabase
      .channel('challenges-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'challenge_progress',
        filter: `couple_id=eq.${coupleId}`,
      }, (payload) => {
        queryClient.invalidateQueries({ queryKey: ['challenges'] });
        const newRow = payload.new as any;
        const oldRow = payload.old as any;
        
        // Partner approved their day
        if (payload.eventType === 'UPDATE') {
          if (newRow?.user_approved !== oldRow?.user_approved ||
              newRow?.partner_approved !== oldRow?.partner_approved) {
            // Don't show toast for own action — only for partner's
            queryClient.invalidateQueries({ queryKey: ['challenges'] });
          }
          // Both approved — day advanced
          if (newRow?.current_day > (oldRow?.current_day || 0)) {
            toast.success('🎉 Day complete! Both approved!', { duration: 5000 });
          }
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [coupleId, queryClient]);

  const startChallengeMutation = useMutation({
    mutationFn: (challengeId: string) =>
      challengeService.startChallenge(challengeId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["challenges"]
      });
      toast.success('Challenge started! 🔥 Both of you are in!')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    }
  });

  const approveDayMutation = useMutation({
    mutationFn: (challengeId: string) =>
      challengeService.approveDay(challengeId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["challenges"]
      });
      if (data?.bothApproved) {
        toast.success('Both approved! Moving to next day 🎉')
      } else {
        toast.success(
          'Your approval recorded! Waiting for partner ⏳'
        )
      }
    },
    onError: (error: Error) => {
      toast.error(error.message)
    }
  });

  const abandonChallengeMutation = useMutation({
    mutationFn: (challengeId: string) =>
      challengeService.abandonChallenge(challengeId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["challenges"]
      });
      toast.info('Challenge abandoned. Start fresh anytime.')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    }
  });

  return {
    challengesQuery,
    startChallengeMutation,
    approveDayMutation,
    abandonChallengeMutation,
  };
};
