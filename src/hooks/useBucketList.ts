import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { bucketListService } from '@/services/bucketlist.service';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';

export const useBucketList = () => {
  const queryClient = useQueryClient();
  const coupleId = useAuthStore(state => state.coupleId);

  const itemsQuery = useQuery({
    queryKey: ['bucketlist', 'items'],
    queryFn: bucketListService.getItems,
    enabled: !!coupleId,
    staleTime: 0,
  });

  // Realtime — sync instantly when partner makes changes
  useEffect(() => {
    if (!coupleId) return;
    const channel = supabase
      .channel('bucketlist-realtime-v2')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'bucket_list_items',
        filter: `couple_id=eq.${coupleId}`,
      }, (payload) => {
        // Always refetch so myApproved/partnerApproved recalculate
        queryClient.invalidateQueries({ queryKey: ['bucketlist'] });

        if (payload.eventType === 'INSERT') {
          toast('🌟 New dream added!', {
            description: (payload.new as any)?.title || '',
          });
        }
        if (payload.eventType === 'UPDATE') {
          const updated = payload.new as any;
          if (updated?.is_completed) {
            toast.success('🎉 Dream achieved together!', { duration: 6000 });
          }
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [coupleId, queryClient]);

  const addItemMutation = useMutation({
    mutationFn: (data: { title: string; category: string; emoji: string }) =>
      bucketListService.addItem(data.title, data.category, data.emoji),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bucketlist'] });
      toast.success('🌟 Dream added to your list!');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const approveItemMutation = useMutation({
    mutationFn: (itemId: string) => bucketListService.approveItem(itemId),
    onMutate: async (itemId: string) => {
      // Optimistic update — immediately show my tick as approved
      await queryClient.cancelQueries({ queryKey: ['bucketlist', 'items'] });
      const previous = queryClient.getQueryData(['bucketlist', 'items']);
      queryClient.setQueryData(['bucketlist', 'items'], (old: any[]) =>
        (old || []).map(item =>
          item.id === itemId ? { ...item, myApproved: true } : item
        )
      );
      return { previous };
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['bucketlist'] });
      if (data?.bothApproved) {
        toast.success('🎉 Dream achieved together!', { duration: 6000 });
      } else {
        toast.success('✓ Approved! Waiting for your partner to confirm...');
      }
    },
    onError: (e: Error, _itemId, context: any) => {
      // Roll back optimistic update on error
      if (context?.previous) {
        queryClient.setQueryData(['bucketlist', 'items'], context.previous);
      }
      toast.error(e.message);
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (itemId: string) => bucketListService.deleteItem(itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bucketlist'] });
      toast.success('Dream removed');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    itemsQuery,
    addItemMutation,
    approveItemMutation,
    deleteItemMutation,
  };
};
