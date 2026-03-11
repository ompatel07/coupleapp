-- Bucket List Dual Approval Columns
ALTER TABLE bucket_list_items
ADD COLUMN IF NOT EXISTS user_approved BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS partner_approved BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS user_approved_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS partner_approved_at TIMESTAMPTZ;

-- Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  couple_id UUID NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage their own notifications"
ON notifications
USING (recipient_id = auth.uid());

ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
