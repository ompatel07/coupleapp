export interface ConflictRequest {
  situation: string;
  partnerPov?: string;
}

export interface AdviceRequest {
  topic: string;
  context?: string;
}

export interface AIResponse {
  analysis?: string;
  advice?: string;
  actionableSteps?: string[];
  reflections?: string;
  rootCause?: string;
  yourPerspective?: string;
  partnerPerspective?: string;
}

export interface GenerateQuestionRequest {
  theme: string;
}

export interface GeneratedQuestionResponse {
  question: string;
  theme: string;
}
