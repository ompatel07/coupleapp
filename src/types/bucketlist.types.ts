export interface BucketListItem {
  id: string;
  couple_id: string;
  added_by: string;
  title: string;
  category: string;
  emoji: string;
  is_completed: boolean;
  completed_at?: string;
  completed_by?: string;
  user_approved: boolean;
  partner_approved: boolean;
  user_approved_at?: string;
  partner_approved_at?: string;
  created_at: string;
  // Computed fields from service
  isPartner1: boolean;
  myApproved: boolean;
  partnerApproved: boolean;
  coupleId: string;
}
