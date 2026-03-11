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

    const { theme } = await req.json();

    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash"
    });

    const prompt = `Generate ONE unique, thought-provoking 
conversation starter question for a couple. 

Theme: ${theme}

Rules:
- Must be open-ended (cannot be answered yes/no)
- Should spark genuine reflection and vulnerability
- Should feel fresh, not generic
- Max 25 words
- No quotation marks in response

Respond ONLY with JSON: 
{"question": "your question", "theme": "${theme}"}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    try {
      const clean = text
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      const parsed = JSON.parse(clean);
      return NextResponse.json(parsed);
    } catch {
      // Parse question directly from text
      const q = text.replace(/"/g, '').trim();
      return NextResponse.json({
        question: q,
        theme
      });
    }

  } catch (err: any) {
    console.error("Question API error:", err);
    if (err.message && err.message.includes('429')) {
      return NextResponse.json({ error: 'AI is temporarily unavailable. Please try again in a few minutes.' }, { status: 503 });
    }
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}
