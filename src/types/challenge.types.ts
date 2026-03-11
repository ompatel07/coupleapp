export interface Challenge {
  id: string;
  name: string;
  description: string;
  duration: number;
  category: "fun" | "communication" | "physical" | "growth" | string;
  difficulty?: string;
  status?: string;
}

export interface ChallengeDay {
  day: number;
  task: string;
  completedByUsers: string[];
}

export interface ActiveChallenge {
  id: string;
  challenge: Challenge;
  startDate: string;
  progress: ChallengeDay[];
}
