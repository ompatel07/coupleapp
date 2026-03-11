import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/questions/:path*',
    '/mood/:path*',
    '/challenges/:path*',
    '/ai/:path*',
    '/profile/:path*',
    '/conflict/:path*',
    '/truth-or-dare/:path*',
    '/bucket-list/:path*',
    '/love-notes/:path*',
    '/pair/:path*',
  ],
}
