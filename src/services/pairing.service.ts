import { supabase } from '@/lib/supabase';
import { authService } from './auth.service';

export const pairingService = {
  generateInvite: async () => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    // Ensure user has a profile row in public.users
    // This fixes the foreign key constraint error
    const { data: existingProfile } = await supabase
      .from('users')
      .select('id')
      .eq('id', user.id)
      .maybeSingle()

    if (!existingProfile) {
      // Create profile if missing
      const { error: profileError } = await supabase
        .from('users')
        .upsert({
          id: user.id,
          name: user.user_metadata?.name
            || user.email?.split('@')[0]
            || 'User',
          email: user.email || '',
        }, { onConflict: 'id' })

      if (profileError) {
        console.error('Profile creation failed:', profileError)
        // Continue anyway — constraint might still work
      }
    }

    // Generate random 8-char uppercase code
    const code = Array.from(
      { length: 8 },
      () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[
        Math.floor(Math.random() * 36)
      ]
    ).join('')

    // expires_at is NOT NULL — always include it
    const expiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    ).toISOString()

    const { data, error } = await supabase
      .from('invites')
      .insert({
        code,
        sender_id: user.id,
        status: 'pending',
        expires_at: expiresAt,
      })
      .select()
      .single()

    if (error) {
      console.error('Invite insert error:', error)
      throw new Error('Failed to generate invite code: ' + error.message)
    }

    return { code: data.code }
  },

  acceptInvite: async (code: string) => {
    const { data: { user } } =
      await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    // Ensure user has a profile row
    await supabase
      .from('users')
      .upsert({
        id: user.id,
        name: user.user_metadata?.name
          || user.email?.split('@')[0]
          || 'User',
        email: user.email || '',
      }, { onConflict: 'id' })

    const cleanCode = code.trim().toUpperCase()

    // Find valid invite
    const { data: invite, error: inviteError } =
      await supabase
        .from('invites')
        .select('*')
        .eq('code', cleanCode)
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .maybeSingle()

    if (inviteError) {
      console.error('Invite lookup error:', inviteError)
      throw new Error('Error looking up code. Try again.')
    }

    if (!invite) {
      throw new Error(
        'Invalid or expired code. ' +
        'Ask your partner to generate a new one.'
      )
    }

    if (invite.sender_id === user.id) {
      throw new Error("You can't pair with yourself!")
    }

    // Check if already in a couple
    const { data: existingCouple } = await supabase
      .from('couples')
      .select('id')
      .or(`partner1_id.eq.${user.id},partner2_id.eq.${user.id}`)
      .maybeSingle()

    if (existingCouple) {
      throw new Error(
        'You are already paired with someone. ' +
        'Disconnect first to pair with a new partner.'
      )
    }

    // Create couple record
    const { error: coupleError } = await supabase
      .from('couples')
      .insert({
        partner1_id: invite.sender_id,
        partner2_id: user.id,
        relationship_start_date: new Date().toISOString().split('T')[0],
        created_at: new Date().toISOString(),
      })

    if (coupleError) {
      console.error('Couple insert error:', coupleError)
      throw new Error('Failed to connect accounts: ' + coupleError.message)
    }

    // Mark invite as accepted
    await supabase
      .from('invites')
      .update({ status: 'accepted' })
      .eq('id', invite.id)

    // Return fresh profile with coupleId
    const profile = await authService.getMe()
    return profile
  },
};
