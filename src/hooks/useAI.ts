import { useMutation, useQuery } from "@tanstack/react-query";
import { aiService } from "@/services/ai.service";
import { ConflictRequest, AdviceRequest, GenerateQuestionRequest } from "@/types/ai.types";

export const useAI = () => {
  const analyzeConflictMutation = useMutation({
    mutationFn: (data: ConflictRequest) => aiService.analyzeConflict(data),
  });

  const getAdviceMutation = useMutation({
    mutationFn: (data: AdviceRequest) => aiService.getAdvice(data),
  });

  const generateQuestionMutation = useMutation({
    mutationFn: (data: GenerateQuestionRequest) => aiService.generateQuestion(data),
  });

  const aiHistoryQuery = useQuery({
    queryKey: ['ai-history'],
    queryFn: aiService.getAIHistory,
  });

  return {
    aiHistoryQuery,
    analyzeConflictMutation,
    getAdviceMutation,
    generateQuestionMutation,
  };
};
