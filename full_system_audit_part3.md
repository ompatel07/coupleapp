# System Audit Part 3

## Environment & Config
### .env.local (Masked)
```env
NEXT_PUBLIC_API_URL=http://l********

NEXT_PUBLIC_SUPABASE_URL="https:/********
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGc********
SUPABASE_SERVICE_ROLE_KEY="eyJhbGc********
GEMINI_API_KEY="AIzaSyB********

```



## FILE: package.json
```json
{
  "name": "couple-app",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint"
  },
  "dependencies": {
    "@base-ui/react": "^1.2.0",
    "@google/generative-ai": "^0.24.1",
    "@hookform/resolvers": "^5.2.2",
    "@supabase/auth-helpers-nextjs": "^0.15.0",
    "@supabase/supabase-js": "^2.99.0",
    "@tanstack/react-query": "^5.90.21",
    "@types/canvas-confetti": "^1.9.0",
    "@types/uuid": "^10.0.0",
    "axios": "^1.13.6",
    "canvas-confetti": "^1.9.4",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "date-fns": "^4.1.0",
    "dotenv": "^17.3.1",
    "framer-motion": "^12.35.0",
    "lucide-react": "^0.577.0",
    "next": "16.1.6",
    "next-themes": "^0.4.6",
    "qrcode.react": "^4.2.0",
    "react": "19.2.3",
    "react-dom": "19.2.3",
    "react-hook-form": "^7.71.2",
    "recharts": "^3.8.0",
    "shadcn": "^4.0.0",
    "sonner": "^2.0.7",
    "tailwind-merge": "^3.5.0",
    "tw-animate-css": "^1.4.0",
    "uuid": "^13.0.0",
    "zod": "^4.3.6",
    "zustand": "^5.0.11"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "babel-plugin-react-compiler": "1.0.0",
    "eslint": "^9",
    "eslint-config-next": "16.1.6",
    "tailwindcss": "^4",
    "typescript": "^5"
  }
}

```



## FILE: next.config.ts
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
        ],
      },
    ];
  },
};

export default nextConfig;

```


## TSC Check Output
```

```

## Database State
```
[dotenv@17.3.1] injecting env (5) from .env.local -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
=== COUPLES ===
[
  {
    "id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "partner1_id": "a60c5731-c808-4927-9cd1-8f55b113f4ac",
    "partner2_id": "ddb71552-30e8-4454-a2e9-daf7f16aa23e",
    "relationship_start_date": null,
    "created_at": "2026-03-10T09:04:30.953081+00:00"
  }
]
=== USERS ===
[
  {
    "id": "ddb71552-30e8-4454-a2e9-daf7f16aa23e",
    "name": "rahulyadav98988",
    "email": "rahulyadav98988@gmail.com"
  },
  {
    "id": "2101fe6e-87f8-44b3-8154-52e7665ff5b9",
    "name": "sonu",
    "email": "ompatel11920042@gmail.com"
  },
  {
    "id": "a60c5731-c808-4927-9cd1-8f55b113f4ac",
    "name": "ompatel1192004",
    "email": "ompatel1192004@gmail.com"
  }
]
=== CHALLENGE_PROGRESS COLUMNS ===
[
  {
    "id": "627efcf6-c5a1-4981-8af6-620f17b92b94",
    "couple_id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "challenge_id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "current_day": 7,
    "completed": true,
    "last_activity": "2026-03-10T09:52:25.239+00:00",
    "user_approved": false,
    "partner_approved": false,
    "day_unlocked_at": "2026-03-10T13:22:41.061942+00:00",
    "missed_days": 0
  },
  {
    "id": "7bf0613b-34c5-4fc8-8aa2-1987792a9cb0",
    "couple_id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "challenge_id": "2eabe23f-7ac4-48b3-a526-97869e771fc4",
    "current_day": 4,
    "completed": false,
    "last_activity": "2026-03-10T10:58:46.68+00:00",
    "user_approved": false,
    "partner_approved": false,
    "day_unlocked_at": "2026-03-10T13:22:41.061942+00:00",
    "missed_days": 0
  }
]
ERROR: null
=== CHALLENGES ===
[
  {
    "id": "7ba6dea5-b23b-4731-b18c-44d36c590871",
    "title": "7-Day Connection Reset",
    "description": "A week of intentional conversations and small acts to reconnect.",
    "duration_days": 7,
    "level": "easy",
    "active": true
  },
  {
    "id": "2eabe23f-7ac4-48b3-a526-97869e771fc4",
    "title": "14-Day Romance Builder",
    "description": "Two weeks of growing romance and intentional affection.",
    "duration_days": 14,
    "level": "medium",
    "active": true
  },
  {
    "id": "dd05a20a-4bee-430f-b2ce-fb30a2c22085",
    "title": "30-Day Relationship Reset",
    "description": "A deep month-long journey to strengthen every dimension of your relationship.",
    "duration_days": 30,
    "level": "deep",
    "active": true
  }
]
=== MOODS (last 5) ===
[
  {
    "id": "b3a7822e-98fd-42f5-a4a5-dbcf2290c939",
    "user_id": "a60c5731-c808-4927-9cd1-8f55b113f4ac",
    "couple_id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "mood": "happy",
    "created_at": "2026-03-10T09:47:27.64365+00:00",
    "note": null,
    "logged_date": "2026-03-10"
  },
  {
    "id": "3758a458-0111-4a0e-b892-e63de97b495a",
    "user_id": "ddb71552-30e8-4454-a2e9-daf7f16aa23e",
    "couple_id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "mood": "stressed",
    "created_at": "2026-03-10T09:05:09.494004+00:00",
    "note": null,
    "logged_date": "2026-03-10"
  }
]
=== RELATIONSHIP_SCORES ===
[
  {
    "id": "dfaedeba-fb0c-470f-a52a-8164fb9ffbfd",
    "couple_id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "score": 50,
    "communication": 0,
    "fun": 0,
    "romance": 0,
    "support": 0,
    "updated_at": "2026-03-10T10:57:25.889+00:00"
  }
]
ERROR: null
=== SETTINGS ===
[
  {
    "id": "ebe0a28d-5de7-495a-88eb-20a17ffcf454",
    "user_id": "a60c5731-c808-4927-9cd1-8f55b113f4ac",
    "spicy_mode": true,
    "notifications_enabled": true
  }
]
=== ANSWERS (last 5) ===
[
  {
    "id": "90fdafa9-c659-420e-b20f-c860acd1b956",
    "question_id": "1b35d312-2b1a-4c5a-815f-65fb639c2d64",
    "user_id": "ddb71552-30e8-4454-a2e9-daf7f16aa23e",
    "couple_id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "answer": "i would do a lot of fun witth you",
    "created_at": "2026-03-10T09:53:32.092947+00:00"
  },
  {
    "id": "0b30b9bc-7675-434e-b3d4-282848865f7a",
    "question_id": "1b35d312-2b1a-4c5a-815f-65fb639c2d64",
    "user_id": "a60c5731-c808-4927-9cd1-8f55b113f4ac",
    "couple_id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "answer": "i wouuld do a lot of fun.",
    "created_at": "2026-03-10T09:53:06.90582+00:00"
  },
  {
    "id": "d774f9a4-e285-467a-835b-3af57b87fe6a",
    "question_id": "ddac3baa-e9af-475c-b682-affdde6e1fb7",
    "user_id": "a60c5731-c808-4927-9cd1-8f55b113f4ac",
    "couple_id": "6d07471c-28e0-4909-bbbd-3a4a8de5cd96",
    "answer": "test answer v2",
    "created_at": "2026-03-10T09:40:09.639428+00:00"
  }
]
=== DAILY_QUESTIONS (count) ===
Total questions: 12
=== AI_MESSAGES TABLE ===
[]
ERROR: null
=== TEST MOOD INSERT ===
Mood insert test error: null
=== TEST GEMINI API ===
Working Gemini models: ["models/gemini-2.5-flash","models/gemini-2.5-pro","models/gemini-2.0-flash","models/gemini-2.0-flash-001","models/gemini-2.0-flash-exp-image-generation","models/gemini-2.0-flash-lite-001","models/gemini-2.0-flash-lite","models/gemini-2.5-flash-preview-tts","models/gemini-2.5-pro-preview-tts","models/gemma-3-1b-it","models/gemma-3-4b-it","models/gemma-3-12b-it","models/gemma-3-27b-it","models/gemma-3n-e4b-it","models/gemma-3n-e2b-it","models/gemini-flash-latest","models/gemini-flash-lite-latest","models/gemini-pro-latest","models/gemini-2.5-flash-lite","models/gemini-2.5-flash-image","models/gemini-2.5-flash-lite-preview-09-2025","models/gemini-3-pro-preview","models/gemini-3-flash-preview","models/gemini-3.1-pro-preview","models/gemini-3.1-pro-preview-customtools","models/gemini-3.1-flash-lite-preview","models/gemini-3-pro-image-preview","models/nano-banana-pro-preview","models/gemini-3.1-flash-image-preview","models/gemini-robotics-er-1.5-preview","models/gemini-2.5-computer-use-preview-10-2025","models/deep-research-pro-preview-12-2025"]

```

## API Tests
```
[dotenv@17.3.1] injecting env (5) from .env.local -- tip: ⚙️  enable debug logging with { debug: true }
Testing against: http://localhost:3000
CONFLICT STATUS: 500
CONFLICT RESPONSE: {
  "error": "[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent: [429 Too Many Requests] You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://ai.google.dev/gemini-api/docs/rate-limits. To monitor your current usage, head to: https://ai.dev/rate-limit. \n* Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_fr
ADVICE STATUS: 500
ADVICE RESPONSE: {
  "error": "[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent: [429 Too Many Requests] You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: ht
QUESTION STATUS: 500
QUESTION RESPONSE: {
  "error": "[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent: [429 Too Many Requests] You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://ai.google.dev/gemini-api/docs/rate-limits. To monitor your current usage, head to: https://ai.dev/rate-limit. \n* Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 0, model: gemini-2.0-flash\n* Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 0, model: gemini-2.0-flash\n* Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_input_token_count, limit: 0, model: gemini-2.0-flash\nPlease retry in 27.725705852s. [{\"@type\":\"type.googleapis.com/google.rpc.Help\",\"links\":[{\"description\":\"Learn more about Gemini API quotas\",\"url\":\"https://ai.google.dev/gemini-api/docs/rate-limits\"}]},{\"@type\":\"type.googleapis.com/google.rpc.QuotaFailure\",\"violations\":[{\"quotaMetric\":\"generativelanguage.googleapis.com/generate_content_free_tier_requests\",\"quotaId\":\"GenerateRequestsPerDayPerProjectPerModel-FreeTier\",\"quotaDimensions\":{\"location\":\"global\",\"model\":\"gemini-2.0-flash\"}},{\"quotaMetric\":\"generativelanguage.googleapis.com/generate_content_free_tier_requests\",\"quotaId\":\"GenerateRequestsPerMinutePerProjectPerModel-FreeTier\",\"quotaDimensions\":{\"location\":\"global\",\"model\":\"gemini-2.0-flash\"}},{\"quotaMetric\":\"generativelanguage.googleapis.com/generate_content_free_tier_input_token_count\",\"quotaId\":\"GenerateContentInputTokensPerModelPerMinute-FreeTier\",\"quotaDimensions\":{\"location\":\"global\",\"model\":\"gemini-2.0-flash\"}}]},{\"@type\":\"type.googleapis.com/google.rpc.RetryInfo\",\"retryDelay\":\"27s\"}]"
}

```
