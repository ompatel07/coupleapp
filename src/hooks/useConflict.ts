import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { conflictService } from '@/services/conflict.service';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';

export const useConflict = () => {
    const queryClient = useQueryClient();
    const coupleId = useAuthStore(state => state.coupleId);

    const activeConflictQuery = useQuery({
        queryKey: ['conflict', 'active'],
        queryFn: conflictService.getActiveConflict,
        refetchInterval: 15000,
    });

    const conflictHistoryQuery = useQuery({
        queryKey: ['conflict', 'history'],
        queryFn: conflictService.getConflictHistory,
    });

    // Supabase Realtime — same pattern as useMood and useChallenges
    useEffect(() => {
        if (!coupleId) return;

        const channel = supabase
            .channel('conflicts-realtime')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'conflicts',
                filter: `couple_id=eq.${coupleId}`,
            }, (payload) => {
                queryClient.invalidateQueries({ queryKey: ['conflict'] });
                const newRow = payload.new as any;
                const oldRow = payload.old as any;

                // Notify partner when conflict is raised
                if (payload.eventType === 'INSERT') {
                    toast.info('⚠️ Your partner has raised a conflict. Please share your side.', {
                        duration: 8000,
                    });
                }

                // Notify raiser when partner submits POV
                if (payload.eventType === 'UPDATE' && newRow?.status === 'analysing' && oldRow?.status === 'waiting_partner') {
                    toast.info('✅ Your partner shared their side. AI is analysing now.', {
                        duration: 6000,
                    });
                }
            })
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [coupleId, queryClient]);

    const raiseConflictMutation = useMutation({
        mutationFn: ({ title, pov }: { title: string; pov: string }) =>
            conflictService.raiseConflict(title, pov),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['conflict'] });
            toast.success('Conflict raised. Waiting for your partner to share their side.');
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const submitPartnerPovMutation = useMutation({
        mutationFn: ({ conflictId, pov }: { conflictId: string; pov: string }) =>
            conflictService.submitPartnerPov(conflictId, pov),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['conflict'] });
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const saveAnswersMutation = useMutation({
        mutationFn: ({ conflictId, role, answers }: {
            conflictId: string;
            role: 'raiser' | 'partner';
            answers: { question: string; answer: string }[];
        }) => conflictService.saveAnswers(conflictId, role, answers),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conflict'] }),
        onError: (e: Error) => toast.error(e.message),
    });

    const resolveConflictMutation = useMutation({
        mutationFn: ({ conflictId, status }: { conflictId: string; status: 'resolved' | 'escalated' }) =>
            conflictService.resolveConflict(conflictId, status),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['conflict'] });
            queryClient.invalidateQueries({ queryKey: ['conflict', 'history'] });
        },
        onError: (e: Error) => toast.error(e.message),
    });

    return {
        activeConflictQuery,
        conflictHistoryQuery,
        raiseConflictMutation,
        submitPartnerPovMutation,
        saveAnswersMutation,
        resolveConflictMutation,
    };
};
