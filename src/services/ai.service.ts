import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/lib/supabase';
import { ConflictRequest, AdviceRequest, AIResponse, GenerateQuestionRequest, GeneratedQuestionResponse } from "@/types/ai.types";

const getAuthHeaders = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${session?.access_token ?? ''}`
  };
};

const saveConversation = async (userMessage: string, aiResponse: string) => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return

  const sessionId = uuidv4()
  await supabase.from('ai_messages').insert([
    { session_id: sessionId, user_id: user.id, sender: 'user', message: userMessage },
    { session_id: sessionId, user_id: user.id, sender: 'ai', message: aiResponse },
  ])
}

export const aiService = {
  analyzeConflict: async (data: ConflictRequest): Promise<AIResponse> => {
    const res = await fetch('/api/ai/conflict', {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await res.text());
    const json = await res.json();
    if (json.rootCause) {
      await saveConversation(data.situation, `Root Cause: ${json.rootCause}\nYour Perspective: ${json.yourPerspective || json.partner1Analysis}\nPartner's Perspective: ${json.partnerPerspective || json.partner2Analysis}`);
    }
    return json;
  },

  getAdvice: async (data: AdviceRequest): Promise<AIResponse> => {
    const res = await fetch('/api/ai/advice', {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await res.text());
    const json = await res.json();
    if (json.advice) {
      await saveConversation(`Topic: ${data.topic} - ${data.context || ""}`, json.advice);
    }
    return json;
  },

  generateQuestion: async (data: GenerateQuestionRequest): Promise<GeneratedQuestionResponse> => {
    const res = await fetch('/api/ai/question', {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await res.text());
    const json = await res.json();
    if (json.question) {
      await saveConversation(`Generate question about ${data.theme}`, json.question);
    }
    return json;
  },

  getAIHistory: async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []
    const { data } = await supabase
      .from('ai_messages')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
    return data || []
  }
};
