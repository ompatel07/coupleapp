export interface Question {
  id: string;
  question: string;
  category: "intimacy" | "fun" | "future" | "values" | "memory";
}

export interface Answer {
  userId: string;
  answer: string;
  submittedAt: string;
}

export interface DailyQuestionResponse {
  question: Question;
  answers: Answer[];
  refresh_count: number;
}
