export interface LoveNote {
  id: string;
  couple_id: string;
  sender_id: string;
  content: string;
  reveal_at: string;
  is_revealed: boolean;
  revealed_at?: string;
  created_at: string;
}

export interface LoveNotesResponse {
  sent: LoveNote[];
  received: LoveNote[];
  pending: LoveNote[];
}
