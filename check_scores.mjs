import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

const { data, error } = await supabase
    .from('relationship_scores')
    .insert({
        couple_id: '6d07471c-28e0-4909-bbbd-3a4a8de5cd96',
        score: 75,
        updated_at: new Date().toISOString(),
    })
    .select()

console.log('Insert result:', JSON.stringify(data))
console.log('Insert error:', JSON.stringify(error))

if (data?.[0]) {
    console.log('Columns:', Object.keys(data[0]).join(', '))
    await supabase.from('relationship_scores')
        .delete()
        .eq('couple_id',
            '6d07471c-28e0-4909-bbbd-3a4a8de5cd96')
}
