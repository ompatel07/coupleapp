import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

console.log('=== COUPLES ===')
const { data: couples } = await supabase
    .from('couples').select('*')
console.log(JSON.stringify(couples, null, 2))

console.log('=== USERS ===')
const { data: users } = await supabase
    .from('users').select('id, name, email')
console.log(JSON.stringify(users, null, 2))

console.log('=== CHALLENGE_PROGRESS COLUMNS ===')
const { data: cp, error: cpErr } = await supabase
    .from('challenge_progress').select('*').limit(5)
console.log(JSON.stringify(cp, null, 2))
console.log('ERROR:', JSON.stringify(cpErr))

console.log('=== CHALLENGES ===')
const { data: ch } = await supabase
    .from('challenges').select('*')
console.log(JSON.stringify(ch, null, 2))

console.log('=== MOODS (last 5) ===')
const { data: moods } = await supabase
    .from('moods').select('*')
    .order('created_at', { ascending: false })
    .limit(5)
console.log(JSON.stringify(moods, null, 2))

console.log('=== RELATIONSHIP_SCORES ===')
const { data: rs, error: rsErr } = await supabase
    .from('relationship_scores').select('*')
console.log(JSON.stringify(rs, null, 2))
console.log('ERROR:', JSON.stringify(rsErr))

console.log('=== SETTINGS ===')
const { data: settings } = await supabase
    .from('settings').select('*').limit(5)
console.log(JSON.stringify(settings, null, 2))

console.log('=== ANSWERS (last 5) ===')
const { data: answers } = await supabase
    .from('answers').select('*')
    .order('created_at', { ascending: false })
    .limit(5)
console.log(JSON.stringify(answers, null, 2))

console.log('=== DAILY_QUESTIONS (count) ===')
const { count } = await supabase
    .from('daily_questions')
    .select('*', { count: 'exact', head: true })
console.log('Total questions:', count)

console.log('=== AI_MESSAGES TABLE ===')
const { data: aim, error: aimErr } = await supabase
    .from('ai_messages').select('*').limit(3)
console.log(JSON.stringify(aim, null, 2))
console.log('ERROR:', JSON.stringify(aimErr))

console.log('=== TEST MOOD INSERT ===')
const { data: authUsers } = await
    supabase.auth.admin.listUsers()
const testUser = authUsers?.users?.[0]
const { data: testCouple } = await supabase
    .from('couples').select('*').limit(1)
    .then(r => r)

if (testUser && testCouple?.[0]) {
    const { error: moodErr } = await supabase
        .from('moods')
        .insert({
            user_id: testUser.id,
            couple_id: testCouple[0].id,
            mood: 'happy',
            logged_date: '2099-01-01',
            note: '__score:4__'
        })
    console.log('Mood insert test error:',
        JSON.stringify(moodErr))
    // cleanup
    await supabase.from('moods')
        .delete()
        .eq('logged_date', '2099-01-01')
}

console.log('=== TEST GEMINI API ===')
const geminiRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`
)
const geminiData = await geminiRes.json()
const workingModels = geminiData.models
    ?.filter((m) =>
        m.supportedGenerationMethods
            ?.includes('generateContent')
    )
    ?.map(m => m.name) || []
console.log('Working Gemini models:',
    JSON.stringify(workingModels))
