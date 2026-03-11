import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const projectRef = url.replace('https://', '').replace('.supabase.co', '')

console.log('Project ref:', projectRef)

const response = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/config/auth`,
    {
        method: 'PATCH',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`
        },
        body: JSON.stringify({
            mailer_autoconfirm: true,
            enable_signup: true,
        })
    }
)

console.log('Status:', response.status)
const data = await response.json()
console.log('Response:', JSON.stringify(data, null, 2))
