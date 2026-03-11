import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(req: NextRequest) {
    try {
        // Auth guard
        const supabaseAdmin = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!
        );
        const authHeader = req.headers.get('authorization');
        if (!authHeader) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        const token = authHeader.replace('Bearer ', '');
        const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token);
        if (authErr || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { raisedByPov, partnerPov, raisedByName, partnerName, title } = await req.json();

        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

        const prompt = `You are a compassionate, wise couples therapist with 20 years of experience. Your entire mission is to SAVE and STRENGTHEN the relationship. You never take sides. You find the truth hidden beneath both perspectives.

A couple has a conflict titled: "${title}"

${raisedByName}'s perspective:
"${raisedByPov}"

${partnerName}'s perspective:
"${partnerPov}"

Analyse deeply. Your response MUST:
1. NEVER suggest breaking up unless there is clear evidence of abuse, violence, sustained contempt, or infidelity
2. Always find the love and intention behind each person's behaviour
3. Identify the REAL underlying need, not just the surface complaint
4. Be specific to THIS couple's situation — no generic advice

Generate 3 targeted interrogation questions for EACH partner — questions that will reveal deeper truth, unmet needs, or hidden feelings. Make them emotionally intelligent, not accusatory.

Respond ONLY with valid JSON:
{
  "severity": "low|medium|high|critical",
  "raisedByAnalysis": "2-3 sentences understanding their feelings and unmet need",
  "partnerAnalysis": "2-3 sentences understanding their feelings and unmet need",
  "rootCause": "The single core underlying issue — be specific and insightful",
  "commonGround": "What both partners secretly agree on or want from this relationship",
  "raisedByQuestions": ["Question 1", "Question 2", "Question 3"],
  "partnerQuestions": ["Question 1", "Question 2", "Question 3"],
  "pathForward": "A warm, specific, actionable 2-3 sentence path to resolution",
  "immediateStep": "One concrete thing they can both do in the next 24 hours",
  "professionalHelp": false,
  "professionalReason": "Only fill this if professionalHelp is true"
}`;

        const result = await model.generateContent(prompt);
        const text = result.response.text().trim();

        try {
            const clean = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            return NextResponse.json(JSON.parse(clean));
        } catch {
            return NextResponse.json({
                severity: 'medium',
                raisedByAnalysis: 'Your feelings are completely valid and deserve to be heard.',
                partnerAnalysis: 'Your perspective matters deeply in this relationship.',
                rootCause: 'A communication gap that can absolutely be bridged with intention.',
                commonGround: 'You both care deeply about this relationship.',
                raisedByQuestions: ['What do you need most right now to feel heard?', 'What would resolution look like for you?', 'What is the feeling underneath your frustration?'],
                partnerQuestions: ['What were you trying to express when this conflict started?', 'What do you wish your partner understood about your perspective?', 'What does this conflict reveal about a need you have?'],
                pathForward: 'Take space to breathe, then come back to each other with curiosity instead of defensiveness. You chose each other — that matters.',
                immediateStep: 'Each of you write down one thing you appreciate about the other and share it tonight.',
                professionalHelp: false,
                professionalReason: '',
            });
        }
    } catch (err: any) {
        console.error('Conflict solve error:', err);
        if (err.message?.includes('429')) {
            return NextResponse.json({ error: 'AI is temporarily unavailable. Please try again in a few minutes.' }, { status: 503 });
        }
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
