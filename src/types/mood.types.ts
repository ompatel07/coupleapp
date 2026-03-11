export interface Mood {
  id: string;
  userId: string;
  moodValue: number;
  moodText: string;
  note?: string;
  loggedAt?: string;
  date?: string;
}

export interface MoodEntry {
  moodValue: number;
  moodText: string;
  note?: string;
  date?: string;
}

export interface MoodHistoryResponse {
  history: Mood[];
  partnerHistory: Mood[];
}
