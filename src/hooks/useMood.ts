import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { moodService } from "@/services/mood.service";
import { MoodEntry } from "@/types/mood.types";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useAuthStore } from "@/store/auth.store";

export const useMood = () => {
  const queryClient = useQueryClient();
  const coupleId = useAuthStore(state => state.coupleId);

  const moodHistoryQuery = useQuery({
    queryKey: ["mood", "history"],
    queryFn: moodService.getMoodHistory,
  });

  useEffect(() => {
    if (!coupleId) return;

    const channel = supabase
      .channel('moods-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'moods',
        filter: `couple_id=eq.${coupleId}`,
      }, () => {
        queryClient.invalidateQueries({ queryKey: ["mood", "history"] });
        toast.info('Your partner just logged their mood');
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [coupleId, queryClient]);

  const logMoodMutation = useMutation({
    mutationFn: (data: MoodEntry) => moodService.logMood(data.moodValue ?? 3, data.note),
    onMutate: async (newMood) => {
      await queryClient.cancelQueries({ queryKey: ["mood", "history"] });
      const previousMoodHistory = queryClient.getQueryData(["mood", "history"]);

      queryClient.setQueryData(["mood", "history"], (old: any) => {
        if (!old) return old;
        const optimisticEntry = {
          id: 'temp-id',
          moodValue: newMood.moodValue ?? 3,
          note: newMood.note || "",
          date: newMood.date || new Date().toISOString().split('T')[0],
        };
        return {
          ...old,
          history: [optimisticEntry, ...(old.history || [])]
        };
      });
      return { previousMoodHistory };
    },
    onError: (err, newMood, context) => {
      if (context?.previousMoodHistory) {
        queryClient.setQueryData(["mood", "history"], context.previousMoodHistory);
      }
      toast.error('Failed to log mood. Try again.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["mood", "history"] });
    },
  });

  return {
    moodHistoryQuery,
    logMoodMutation,
  };
};
