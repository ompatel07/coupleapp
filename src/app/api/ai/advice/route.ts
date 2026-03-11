import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const genAI = new GoogleGenerativeAI(
  process.env.GEMINI_API_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { topic, context } = await req.json();

    const isWeeklyInsight =
      topic === 'weekly_relationship_insight';

    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash"
    });

    let prompt: string;

    if (isWeeklyInsight) {
      prompt = `Write a warm, sweet weekly relationship 
insight for a couple. MAXIMUM 2 sentences. Be specific, 
poetic, and actionable. End with a single emoji. 
No generic advice. Make it feel personal and magical.`;
    } else {
      prompt = `You are a compassionate relationship coach.
Topic: ${topic}
${context ? `Context: ${context}` : ''}

Give warm, practical relationship advice. Be specific and 
actionable. Write 2-3 short paragraphs. Use empathetic 
language. Focus on what they can do TODAY.

Respond ONLY with JSON: {"advice": "your advice here"}`;
    }

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    if (isWeeklyInsight) {
      // Return the text directly as advice
      return NextResponse.json({
        advice: text.replace(/```/g, '').trim()
      });
    }

    try {
      const clean = text
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      const parsed = JSON.parse(clean);
      return NextResponse.json(parsed);
    } catch {
      return NextResponse.json({ advice: text });
    }

  } catch (err: any) {
    console.error("Advice API error:", err);
    if (err.message && err.message.includes('429')) {
      return NextResponse.json({ error: 'AI is temporarily unavailable. Please try again in a few minutes.' }, { status: 503 });
    }
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}
