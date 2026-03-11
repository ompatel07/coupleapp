import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(req: NextRequest) {
  try {
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const authHeader = req.headers.get('authorization');
    if (!authHeader) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { partnerName, userName, vibe, excludedQuestions = [] } = await req.json();

    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const avoidList = excludedQuestions.length > 0
      ? `\nDo NOT repeat these recent questions:\n${excludedQuestions.slice(-5).join('\n')}`
      : '';

    const vibePrompt = vibe === 'Roleplay' 
      ? 'This should be a playful, slightly daring roleplay scenario question.' 
      : vibe === 'Deep' 
      ? 'This should be a deep, intensely intimate emotional question about your connection or desires.'
      : 'This should be a fun, flirty, teasing question that builds anticipation.';

    const prompt = `Generate one flirty, intimate, or boldly romantic conversation question for a couple named ${userName} and ${partnerName}.
Vibe: ${vibe || 'Flirty'}
${vibePrompt}
The question should be:
- Exciting and a little daring but never explicit or crude
- Focused on desire, attraction, deep feelings, fantasy, or intimate memories
- Personal and direct — use their names occasionally
- Something that would make them both smile and blush slightly
- 1-2 sentences only${avoidList}

Respond with ONLY the question. No quotes, no explanation.`;

    const result = await model.generateContent(prompt);
    return NextResponse.json({ question: result.response.text().trim() });
  } catch (err: any) {
    if (err.message?.includes('429')) {
      return NextResponse.json({ error: 'AI temporarily unavailable.' }, { status: 503 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
