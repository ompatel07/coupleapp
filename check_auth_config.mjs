import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const projectRef = url.replace('https://', '').replace('.supabase.co', '')

const res = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/config/auth`,
    {
        headers: {
            'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`
        }
    }
)
console.log('Status:', res.status)
const data = await res.json()
console.log('mailer_autoconfirm:', data.mailer_autoconfirm)
console.log('enable_signup:', data.enable_signup)
console.log('Full config:', JSON.stringify(data, null, 2))
