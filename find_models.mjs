import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const key = process.env.GEMINI_API_KEY

const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`
)
const data = await response.json()

console.log('Available models:')
data.models?.forEach(m => {
    if (m.supportedGenerationMethods?.includes(
        'generateContent'
    )) {
        console.log(' ✅', m.name)
    }
})
