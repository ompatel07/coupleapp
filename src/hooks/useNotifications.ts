import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { notificationsService } from '@/services/notifications.service';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

export const useNotifications = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const router = useRouter();

  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationsService.getMyNotifications,
    refetchInterval: 30000,
  });

  const notifications = notificationsQuery.data || [];
  const unreadCount = notifications.filter((n: any) => !n.is_read).length;
  const unreadNotifications = notifications.filter((n: any) => !n.is_read);

  // Realtime — new notifications appear instantly
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel('notifications-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `recipient_id=eq.${user.id}`,
      }, (payload) => {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        const n = payload.new as any;
        // Show rich toast with navigation
        toast(n.title, {
          description: n.message,
          duration: 8000,
          action: {
            label: 'Go →',
            onClick: () => {
              notificationsService.markRead(n.id);
              router.push(n.link);
            },
          },
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id, queryClient, router]);

  const markReadMutation = useMutation({
    mutationFn: notificationsService.markRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: notificationsService.markAllRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return {
    notifications,
    unreadCount,
    unreadNotifications,
    notificationsQuery,
    markReadMutation,
    markAllReadMutation,
  };
};
