import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { loveNotesService } from '@/services/lovenotes.service';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';

export const useLoveNotes = () => {
  const queryClient = useQueryClient();
  const coupleId = useAuthStore(state => state.coupleId);

  const notesQuery = useQuery({
    queryKey: ['lovenotes'],
    queryFn: loveNotesService.getNotes,
    refetchInterval: 10000, // Check every 10 seconds for newly revealed notes
  });

  // Realtime — unique channel name 'lovenotes-realtime'
  useEffect(() => {
    if (!coupleId) return;
    const channel = supabase
      .channel('lovenotes-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'love_notes',
        filter: `couple_id=eq.${coupleId}`,
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['lovenotes'] });
        toast.info('💌 A love note is on its way to you...', { duration: 6000 });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [coupleId, queryClient]);

  const sendNoteMutation = useMutation({
    mutationFn: ({ content, revealDelayHours }: { content: string; revealDelayHours: number }) =>
      loveNotesService.sendNote(content, revealDelayHours),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lovenotes'] });
      toast.success('💌 Love note sent! It will reveal soon.');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (noteId: string) => loveNotesService.deleteNote(noteId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lovenotes'] }),
  });

  return { notesQuery, sendNoteMutation, deleteNoteMutation };
};
