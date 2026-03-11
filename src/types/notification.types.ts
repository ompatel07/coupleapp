export interface AppNotification {
  id: string;
  couple_id: string;
  recipient_id: string;
  type: string;
  title: string;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
}
