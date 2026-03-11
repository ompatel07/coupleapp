import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const BASE = process.env.NEXT_PUBLIC_API_URL
    || 'http://localhost:3000'

console.log('Testing against:', BASE)

// Test conflict route
try {
    const r = await fetch(`${BASE}/api/ai/conflict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            situation: 'We argued about household chores and it got heated. I feel like I do everything.',
            partnerPov: 'I feel like my contributions are never recognized even though I work long hours.'
        })
    })
    const data = await r.json()
    console.log('CONFLICT STATUS:', r.status)
    console.log('CONFLICT RESPONSE:',
        JSON.stringify(data, null, 2).slice(0, 500))
} catch (e) {
    console.log('CONFLICT ERROR:', e.message)
}

// Test advice route
try {
    const r = await fetch(`${BASE}/api/ai/advice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            topic: 'Communication',
            context: 'We struggle to talk about feelings'
        })
    })
    const data = await r.json()
    console.log('ADVICE STATUS:', r.status)
    console.log('ADVICE RESPONSE:',
        JSON.stringify(data, null, 2).slice(0, 300))
} catch (e) {
    console.log('ADVICE ERROR:', e.message)
}

// Test question route
try {
    const r = await fetch(`${BASE}/api/ai/question`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: 'Our Future' })
    })
    const data = await r.json()
    console.log('QUESTION STATUS:', r.status)
    console.log('QUESTION RESPONSE:',
        JSON.stringify(data, null, 2))
} catch (e) {
    console.log('QUESTION ERROR:', e.message)
}
