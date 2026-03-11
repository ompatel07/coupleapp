import { supabaseAdmin } from '@/lib/supabase-admin';
import { NextRequest, NextResponse } from 'next/server';

// Server-only route — SERVICE_ROLE_KEY never sent to client
export async function POST(req: NextRequest) {
    try {
        const { userId } = await req.json()
        if (!userId) {
            return NextResponse.json(
                { error: 'userId required' },
                { status: 400 }
            )
        }

        // Check if admin client is configured
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
        if (!serviceKey) {
            console.error('SUPABASE_SERVICE_ROLE_KEY is not set')
            return NextResponse.json(
                { error: 'Server configuration error' },
                { status: 500 }
            )
        }

        const { error } = await supabaseAdmin.auth.admin
            .updateUserById(userId, { email_confirm: true })

        if (error) {
            console.error('Confirm error:', error)
            return NextResponse.json(
                { error: error.message },
                { status: 400 }
            )
        }

        return NextResponse.json({ success: true })
    } catch (err: unknown) {
        const message = err instanceof Error
            ? err.message
            : 'Unknown error'
        console.error('Confirm route error:', message)
        return NextResponse.json(
            { error: message },
            { status: 500 }
        )
    }
}
