import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Try each possible value to find what's allowed
const testValues = [
    'great', 'good', 'okay', 'low', 'struggling',
    'happy', 'sad', 'neutral', 'angry', 'anxious',
    '1', '2', '3', '4', '5',
    'GREAT', 'GOOD', 'OKAY',
    'excellent', 'terrible', 'bad', 'normal',
]

const { data: authUsers } = await
    supabase.auth.admin.listUsers()
const testUserId = authUsers?.users?.[0]?.id

for (const val of testValues) {
    const { error } = await supabase
        .from('moods')
        .insert({
            user_id: testUserId,
            couple_id: '6d07471c-28e0-4909-bbbd-3a4a8de5cd96',
            mood: val,
            logged_date: '2099-01-01',
        })

    if (!error) {
        console.log('✅ ALLOWED:', val)
        // Clean up
        await supabase.from('moods')
            .delete()
            .eq('user_id', testUserId)
            .eq('logged_date', '2099-01-01')
    } else if (error.code === '23514') {
        console.log('❌ REJECTED:', val)
    } else {
        console.log('⚠️ OTHER ERROR for', val, ':',
            error.message)
    }
}
