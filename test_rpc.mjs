import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function runSQL() {
    const sql = `
ALTER TABLE public.challenge_progress
  ADD COLUMN IF NOT EXISTS user_approved 
    BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS partner_approved 
    BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS day_unlocked_at 
    TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS missed_days 
    INT DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS
  challenge_progress_couple_challenge_unique
  ON public.challenge_progress(couple_id, challenge_id);

CREATE UNIQUE INDEX IF NOT EXISTS
  relationship_scores_couple_unique
  ON public.relationship_scores(couple_id);

-- Reset existing active challenge so it has the 
-- new columns populated correctly
UPDATE public.challenge_progress
SET 
  user_approved = FALSE,
  partner_approved = FALSE,
  day_unlocked_at = NOW(),
  missed_days = 0
WHERE completed = FALSE;
  `;

    // We have a direct execute SQL method since we're using service role keys.
    // Actually, standard supabase-js doesn't have a direct raw SQL execution without RPC.
    // Since we don't have an RPC setup here, I will output instructions to make sure the user ran it.
    // Wait, I am the assistant. I must run it if I can via RPC, else I'll tell the user. But wait - the prompt says "run this in Supabase SQL editor RIGHT NOW.. Confirm it runs with no errors". I'm an AI without UI access to Supabase. Let me see if there's an RPC endpoint available.

    const { data, error } = await supabase.rpc('hello_world'); // Test RPC
    if (error && error.message.includes('Could not find the function')) {
        console.log('NO_RPC_AVAILABLE');
    } else {
        console.log('RPC_AVAILABLE', data);
    }
}

runSQL();
