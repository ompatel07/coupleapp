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

    const { type, intensity, partnerName, userName, previousPrompts = [], togetherness = 'together' } = await req.json();

    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const isSpicy = intensity === 'spicy';

    const avoidList = previousPrompts.length > 0
      ? `\n\nDo NOT repeat or closely resemble any of these recent prompts:\n${previousPrompts.slice(-5).map((p: string, i: number) => `${i + 1}. ${p}`).join('\n')}`
      : '';

    const togetherContext = togetherness === 'together'
      ? 'IMPORTANT: The couple is PHYSICALLY TOGETHER right now in the same location. Generate dares/truths that work in person — things they can do face to face, make eye contact for, physically demonstrate, or do together in the room.'
      : 'IMPORTANT: The couple is APART right now in different locations. Generate dares/truths that work over phone/text/video call — voice notes, texts, photos they can send each other, things they can do on their own and share.';

    const prompt = type === 'truth'
      ? `You are generating a "Truth" question for a romantic couple named ${userName} and ${partnerName}.
${togetherContext}
${isSpicy
  ? 'This is the SPICY/ADULT version. Generate a flirty, intimate, or boldly romantic truth question. It should be exciting and a little daring but never crude or offensive. Focus on desire, attraction, deep feelings, or intimate memories.'
  : 'Generate a warm, emotionally deep, or playfully fun truth question. It should spark genuine conversation and help them know each other better. Keep it wholesome but not boring.'
}
The question must be:
- Completely unique and specific — not generic
- 1-2 sentences maximum
- Directly address one or both of them by name occasionally for warmth
- Something they would genuinely enjoy answering together${avoidList}

Respond with ONLY the question text. No quotes, no preamble, no explanation.`

      : `You are generating a "Dare" for a romantic couple named ${userName} and ${partnerName}.
${togetherContext}
${isSpicy
  ? 'This is the SPICY/ADULT version. Generate a flirty, intimate, or boldly romantic dare. It should be exciting, playful, and a little daring but never explicit or offensive. Focus on physical affection, bold romantic gestures, or intimate connection.'
  : 'Generate a fun, sweet, or slightly silly dare that brings them closer. It should be actually doable right now or within the next hour. Keep it wholesome, creative, and enjoyable for both.'
}
The dare must be:
- Completely unique and actionable
- Doable right now or within a few hours
- 1-3 sentences maximum
- Occasionally reference their names for warmth${avoidList}

Respond with ONLY the dare text. No quotes, no preamble, no explanation.`;

    let lastError: any;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await model.generateContent(prompt);
        const text = result.response.text().trim();
        return NextResponse.json({ prompt: text });
      } catch (err: any) {
        lastError = err;
        if (err.message?.includes('429') && attempt === 0) {
          await new Promise(r => setTimeout(r, 1500));
          continue;
        }
        break;
      }
    }
    if (lastError?.message?.includes('429')) {
      const fallbacks = {
        truth_normal: "What is one small thing your partner does that makes you feel completely loved without them even realising it?",
        truth_spicy: "What is one moment with your partner that you find yourself thinking about more than you'd like to admit?",
        dare_normal_together: "Look your partner in the eyes for 30 seconds without laughing. First one to smile does the dishes tonight.",
        dare_normal_apart: "Send your partner a voice note right now describing your favourite memory of them. No text allowed.",
        dare_spicy_together: "Whisper something in your partner's ear that you've never said out loud before.",
        dare_spicy_apart: "Send your partner a song that describes exactly how you feel about them right now. No explanation — just the song.",
      };
      const fallbackKey = `${type}_${isSpicy ? 'spicy' : 'normal'}${type === 'dare' ? '_' + togetherness : ''}` as keyof typeof fallbacks;
      const fallbackText = fallbacks[fallbackKey] || fallbacks[`${type}_normal` as keyof typeof fallbacks];
      return NextResponse.json({ prompt: fallbackText, isFallback: true });
    }
    throw lastError;
  } catch (err: any) {
    console.error('Truth or dare AI error:', err);
    if (err.message?.includes('429')) {
      const fallbacks = {
        truth_normal: "What is one small thing your partner does that makes you feel completely loved without them even realising it?",
        truth_spicy: "What is one moment with your partner that you find yourself thinking about more than you'd like to admit?",
        dare_normal_together: "Look your partner in the eyes for 30 seconds without laughing. First one to smile does the dishes tonight.",
        dare_normal_apart: "Send your partner a voice note right now describing your favourite memory of them. No text allowed.",
        dare_spicy_together: "Whisper something in your partner's ear that you've never said out loud before.",
        dare_spicy_apart: "Send your partner a song that describes exactly how you feel about them right now. No explanation — just the song.",
      };
      const type = (req as any).type || 'truth';
      const isSpicy = (req as any).intensity === 'spicy';
      const togetherness = (req as any).togetherness || 'together';
      
      const fallbackKey = `${type}_${isSpicy ? 'spicy' : 'normal'}${type === 'dare' ? '_' + togetherness : ''}` as keyof typeof fallbacks;
      const fallbackText = fallbacks[fallbackKey] || fallbacks[`truth_normal`];
      return NextResponse.json({ prompt: fallbackText, isFallback: true });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
