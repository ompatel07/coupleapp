import { useState } from "react";

const features = [
  {
    id: "auth",
    icon: "🔐",
    domain: "Authentication & Identity",
    color: "#E8D5F5",
    accent: "#9B59B6",
    status: "existing",
    features: [
      {
        name: "Sign Up",
        status: "existing",
        priority: "P0",
        description: "Email + password registration with name fields.",
        refined: "Add profile photo upload at signup. Include relationship start date picker — this powers anniversary reminders and streak context.",
        endpoints: ["POST /auth/signup"],
        new: false,
      },
      {
        name: "Login",
        status: "existing",
        priority: "P0",
        description: "JWT-based email/password login.",
        refined: "Add 'Remember me' toggle. Show partner's avatar in greeting post-login for emotional warmth.",
        endpoints: ["POST /auth/login"],
        new: false,
      },
      {
        name: "Auth State Persistence",
        status: "existing",
        priority: "P0",
        description: "Token stored in localStorage.",
        refined: "Wrap with Zustand persist middleware. Auto-refresh or gracefully re-prompt login on expiry with a non-jarring modal — not a full redirect.",
        endpoints: ["GET /auth/me"],
        new: false,
      },
      {
        name: "Forgot Password",
        status: "new",
        priority: "P1",
        description: "Users will forget passwords. No recovery = churn.",
        refined: "Email-based OTP reset flow. Backend endpoint needs to be added, but frontend should have the UI ready.",
        endpoints: ["POST /auth/forgot-password (future)"],
        new: true,
      },
      {
        name: "User Profile Settings",
        status: "existing",
        priority: "P1",
        description: "Basic account info page.",
        refined: "Allow editing: name, profile photo, notification preferences, relationship date, timezone. Timezone matters for daily question scheduling.",
        endpoints: ["GET /auth/me", "PATCH /auth/profile (future)"],
        new: false,
      },
    ],
  },
  {
    id: "pairing",
    icon: "💞",
    domain: "Pairing System",
    color: "#FFE4E8",
    accent: "#E74C6E",
    status: "existing",
    features: [
      {
        name: "Generate Invite Code",
        status: "existing",
        priority: "P0",
        description: "User A generates a code to share.",
        refined: "Display as a large, visually prominent code with one-tap copy. Add QR code generation (client-side, no backend needed) for in-person pairing. Show expiry countdown if codes expire.",
        endpoints: ["POST /auth/invite"],
        new: false,
      },
      {
        name: "Accept Invite Code",
        status: "existing",
        priority: "P0",
        description: "User B enters code and becomes paired.",
        refined: "Auto-format input (uppercase, spacing). On success: trigger a 'You're connected!' celebration animation with confetti. Replace JWT token silently in background.",
        endpoints: ["POST /auth/accept-invite"],
        new: false,
      },
      {
        name: "Partner Profile Preview",
        status: "new",
        priority: "P1",
        description: "Once paired, show partner's name/avatar throughout the app.",
        refined: "Fetch partner details and show them in sidebar, dashboard header. 'You & [Partner Name]' branding throughout. Makes the app feel personal immediately.",
        endpoints: ["GET /auth/me (coupleId context)"],
        new: true,
      },
      {
        name: "Unpair / Disconnect",
        status: "new",
        priority: "P2",
        description: "Couples break up or want to reset.",
        refined: "Settings option with double-confirmation. Data retention choice: 'Delete shared history' or 'Keep your answers'. Sensitive UX — no dark patterns.",
        endpoints: ["DELETE /auth/couple (future)"],
        new: true,
      },
    ],
  },
  {
    id: "questions",
    icon: "💬",
    domain: "Daily Questions",
    color: "#FFF3CD",
    accent: "#F39C12",
    status: "existing",
    features: [
      {
        name: "Daily Question Display",
        status: "existing",
        priority: "P0",
        description: "Fetch and show the daily question.",
        refined: "Full-screen hero card design. Show category badge (intimacy, fun, future, values). Display time until next question refreshes. Subtle 'Question #47 of your journey' counter for streak feel.",
        endpoints: ["GET /questions/daily-question"],
        new: false,
      },
      {
        name: "Answer Submission",
        status: "existing",
        priority: "P0",
        description: "User types and submits their answer.",
        refined: "Rich text area with character count. Auto-save draft every 10s (localStorage). 'Partner hasn't answered yet' state with a pulsing indicator. Lock answer after submission — no editing to preserve authenticity.",
        endpoints: ["POST /questions/answer"],
        new: false,
      },
      {
        name: "Answer Reveal",
        status: "existing",
        priority: "P0",
        description: "Compare both partners' answers.",
        refined: "Card-flip animation reveals partner's answer only when BOTH have answered. Side-by-side or stacked view. Highlight differences/similarities with AI diff (add-on). Add emoji reaction to partner's answer.",
        endpoints: ["GET /questions/daily-question (answers field)"],
        new: false,
      },
      {
        name: "Question Refresh",
        status: "existing",
        priority: "P1",
        description: "Refresh count tracked on backend.",
        refined: "Show remaining refreshes (e.g., '2 refreshes left today'). Animate card exit/entry. Explain why refreshes are limited — to encourage engagement with harder questions.",
        endpoints: ["GET /questions/daily-question (refresh_count)"],
        new: false,
      },
      {
        name: "Question History",
        status: "new",
        priority: "P1",
        description: "Browse past questions and answers.",
        refined: "Timeline view of all past Q&A pairs. Filter by category. Searchable. This becomes a 'relationship journal' — one of the most emotionally powerful features over time.",
        endpoints: ["GET /questions/history (future)"],
        new: true,
      },
      {
        name: "Answer Reactions",
        status: "new",
        priority: "P2",
        description: "React to partner's answer with emoji.",
        refined: "Quick emoji picker (❤️ 😄 🤔 😮 🥹). Stored client-side first, then synced. Drives engagement loop after reveal.",
        endpoints: ["POST /questions/reaction (future)"],
        new: true,
      },
      {
        name: "Question Categories & Themes",
        status: "new",
        priority: "P2",
        description: "Questions grouped by category.",
        refined: "Show category on question card: 'Intimacy', 'Dreams', 'Playful', 'Values', 'Memory Lane'. Let couples optionally weight preferred categories in settings.",
        endpoints: ["GET /questions/daily-question (category field — already exists)"],
        new: true,
      },
    ],
  },
  {
    id: "mood",
    icon: "🌈",
    domain: "Mood Tracking",
    color: "#D5F5E3",
    accent: "#27AE60",
    status: "existing",
    features: [
      {
        name: "Log Daily Mood",
        status: "existing",
        priority: "P0",
        description: "User logs their mood.",
        refined: "Emoji-based selector (5–7 moods) with optional short note. One-tap logging — friction must be near zero. Time-of-day context ('Good morning! How are you feeling?'). Animate selected mood with bounce effect.",
        endpoints: ["POST /mood/mood"],
        new: false,
      },
      {
        name: "Mood History",
        status: "existing",
        priority: "P0",
        description: "View past mood logs.",
        refined: "Dual-line chart: your mood vs partner's mood over time. Sparkline on dashboard for quick glance. Color-coded calendar heatmap view (like GitHub contributions). Filter by week/month.",
        endpoints: ["GET /mood/mood-history"],
        new: false,
      },
      {
        name: "Partner Mood Visibility",
        status: "new",
        priority: "P1",
        description: "See partner's mood (if they've logged it).",
        refined: "Show partner's mood on dashboard with a soft, non-intrusive indicator. If partner logged 'low' mood, show a gentle prompt: 'Send [Partner] some love today 💌'. Requires couple consent in settings.",
        endpoints: ["GET /mood/mood-history (couple context)"],
        new: true,
      },
      {
        name: "Mood Correlation Insights",
        status: "new",
        priority: "P2",
        description: "AI-detected patterns in shared mood data.",
        refined: "'You two tend to feel happiest on weekends.' 'Your moods align 73% of the time.' Generated weekly. Uses existing AI infrastructure.",
        endpoints: ["POST /ai/advice (mood context)"],
        new: true,
      },
      {
        name: "Mood Streak",
        status: "new",
        priority: "P2",
        description: "Encourage consistent logging.",
        refined: "Show logging streak (🔥 14 days). Gentle reminder notification if not logged by evening. Don't punish missed days — show 'longest streak' instead of reset.",
        endpoints: ["Client-side from mood history data"],
        new: true,
      },
    ],
  },
  {
    id: "challenges",
    icon: "🏆",
    domain: "Relationship Challenges",
    color: "#D6EAF8",
    accent: "#2980B9",
    status: "existing",
    features: [
      {
        name: "Browse Challenges",
        status: "existing",
        priority: "P0",
        description: "View available challenges.",
        refined: "Card grid with challenge name, duration, category (fun, communication, physical, growth), difficulty badge. 'Recommended for you' section based on mood/history. Filter and sort.",
        endpoints: ["GET /challenges"],
        new: false,
      },
      {
        name: "Start a Challenge",
        status: "existing",
        priority: "P0",
        description: "Begin a challenge as a couple.",
        refined: "Confirmation screen with challenge overview and what to expect. Show that BOTH partners need to participate. Lock from starting two conflicting challenges simultaneously.",
        endpoints: ["POST /challenges/start-challenge"],
        new: false,
      },
      {
        name: "Complete Challenge Day",
        status: "existing",
        priority: "P0",
        description: "Mark daily task as done.",
        refined: "Show today's specific task clearly. Both partners must mark complete. Progress ring animation on completion. Celebration micro-animation on final day.",
        endpoints: ["POST /challenges/complete-day"],
        new: false,
      },
      {
        name: "Challenge Progress Tracker",
        status: "existing",
        priority: "P0",
        description: "See how far along you are.",
        refined: "Day-by-day visual progress bar. Show partner's completion status per day. 'Day 4 of 7 — You're over halfway!' motivational copy. Estimated completion date.",
        endpoints: ["GET /challenges (active challenge state)"],
        new: false,
      },
      {
        name: "Challenge History",
        status: "new",
        priority: "P1",
        description: "View completed challenges.",
        refined: "'Trophies' or badges for completed challenges. Display completion date and duration. Adds a sense of accumulated relationship achievement.",
        endpoints: ["GET /challenges/history (future)"],
        new: true,
      },
      {
        name: "Challenge Reminders",
        status: "new",
        priority: "P1",
        description: "Don't let challenges die on day 2.",
        refined: "Push/email reminder if daily task not completed by a set time. 'Day 3 task is waiting for you and [Partner]!' Opt-in in settings.",
        endpoints: ["Client notification + future backend webhook"],
        new: true,
      },
    ],
  },
  {
    id: "ai",
    icon: "🤖",
    domain: "AI Features",
    color: "#F9EBEA",
    accent: "#C0392B",
    status: "existing",
    features: [
      {
        name: "Conflict Analysis",
        status: "existing",
        priority: "P0",
        description: "AI analyzes a described conflict.",
        refined: "Text area for describing the situation. Structured output: root cause, each partner's likely perspective, actionable steps. Emphasize this is a safe, non-judgmental space. Show disclaimer about AI limitations.",
        endpoints: ["POST /ai/conflict"],
        new: false,
      },
      {
        name: "Relationship Advice",
        status: "existing",
        priority: "P0",
        description: "General AI relationship advice.",
        refined: "Topic selector (communication, trust, intimacy, fun, long-distance, etc.) + free text. Response in structured sections. 'Was this helpful?' feedback loop. Save advice to personal journal.",
        endpoints: ["POST /ai/advice"],
        new: false,
      },
      {
        name: "AI Question Generator",
        status: "existing",
        priority: "P1",
        description: "AI generates a custom question.",
        refined: "Let couple choose a theme, then generate a bespoke question outside the daily queue. Great for date nights. 'Generate a deep question about our future together.'",
        endpoints: ["POST /ai/question"],
        new: false,
      },
      {
        name: "Weekly AI Relationship Summary",
        status: "new",
        priority: "P1",
        description: "AI synthesizes the week's data.",
        refined: "'This week you logged 5 moods, completed 3 challenge days, and answered 7 questions. Here's what we noticed...' Generated from mood + question + challenge data. Sent as in-app notification on Sunday.",
        endpoints: ["POST /ai/advice (aggregated context)"],
        new: true,
      },
      {
        name: "AI Conversation Starters",
        status: "new",
        priority: "P2",
        description: "Quick prompts for deeper talks.",
        refined: "Tinder-style swipeable cards with conversation starters. Couple swipes right on ones they want to discuss. Shared queue visible to both. Powered by AI generation.",
        endpoints: ["POST /ai/question"],
        new: true,
      },
      {
        name: "Mood-Aware AI Check-in",
        status: "new",
        priority: "P2",
        description: "AI responds differently based on current mood.",
        refined: "If both partners log low mood on same day, AI offers a gentle prompt: 'Tough day for both of you. Here's a simple exercise to feel more connected.' Proactive, not reactive.",
        endpoints: ["POST /ai/advice + GET /mood/mood-history"],
        new: true,
      },
    ],
  },
  {
    id: "dashboard",
    icon: "🏠",
    domain: "Dashboard & Home",
    color: "#EBF5FB",
    accent: "#1A73E8",
    status: "new",
    features: [
      {
        name: "Today's Overview",
        status: "new",
        priority: "P0",
        description: "Single-glance daily summary.",
        refined: "Show: daily question status (answered/pending), mood logged (yes/no), active challenge progress, partner's last activity. The 'daily to-do list' for the relationship.",
        endpoints: ["Multiple endpoints aggregated"],
        new: true,
      },
      {
        name: "Couple Streak Counter",
        status: "new",
        priority: "P1",
        description: "Days in a row both partners engaged.",
        refined: "Prominent streak display like Duolingo. Counts days where BOTH answered the question. 'You and [Partner] are on a 🔥 23-day streak!' Freeze mechanic: one free pass per month.",
        endpoints: ["Client-computed from question history"],
        new: true,
      },
      {
        name: "Partner Activity Status",
        status: "new",
        priority: "P1",
        description: "Know if partner has engaged today.",
        refined: "'[Partner] answered today's question ✓' or '[Partner] hasn't logged in today.' Not surveillance — framed as connection awareness. Toggle in privacy settings.",
        endpoints: ["GET /auth/me (couple context)"],
        new: true,
      },
      {
        name: "Relationship Timeline",
        status: "new",
        priority: "P2",
        description: "Visual journey of the relationship in the app.",
        refined: "Scrollable timeline: 'Day 1: First question answered', 'Day 14: Completed first challenge', 'Day 30: 🔥 Streak milestone'. Makes the app feel like a shared memory book.",
        endpoints: ["Client-composed from all endpoints"],
        new: true,
      },
    ],
  },
  {
    id: "notifications",
    icon: "🔔",
    domain: "Notifications & Engagement",
    color: "#FEF9E7",
    accent: "#D4AC0D",
    status: "new",
    features: [
      {
        name: "In-App Notifications",
        status: "new",
        priority: "P1",
        description: "Alert system within the app.",
        refined: "Notification bell in header. Types: partner answered question, challenge reminder, mood reminder, AI weekly summary, milestone achieved. Mark all read. Badge count.",
        endpoints: ["Client-side + future POST /notifications"],
        new: true,
      },
      {
        name: "Daily Question Reminder",
        status: "new",
        priority: "P1",
        description: "Remind users to answer each day.",
        refined: "Browser push notification at user-set time (default 8pm). 'Today's question is waiting for you 💬.' Only send if not yet answered. Opt-in during onboarding.",
        endpoints: ["Web Push API (client-side)"],
        new: true,
      },
      {
        name: "Partner Answer Notification",
        status: "new",
        priority: "P1",
        description: "Alert when partner submits their answer.",
        refined: "'[Partner] just answered today's question! See if you match 👀.' In-app + optional push. This is the key engagement hook — drives the other partner to open the app.",
        endpoints: ["Polling or future Supabase Realtime"],
        new: true,
      },
    ],
  },
  {
    id: "onboarding",
    icon: "🌱",
    domain: "Onboarding & Retention",
    color: "#F4ECF7",
    accent: "#7D3C98",
    status: "new",
    features: [
      {
        name: "Welcome Onboarding Flow",
        status: "new",
        priority: "P0",
        description: "First-time user experience.",
        refined: "3–4 screen swipeable intro after signup: what the app does, how pairing works, what to expect daily. Skip option. Do NOT dump all info at once — progressive disclosure.",
        endpoints: ["None — UI only"],
        new: true,
      },
      {
        name: "Pairing Prompt (Unpaired Users)",
        status: "new",
        priority: "P0",
        description: "Nudge unpaired users to connect.",
        refined: "Persistent but non-blocking banner: 'Connect with your partner to unlock all features.' Show what they're missing. Makes pairing feel like an unlock, not a requirement.",
        endpoints: ["Zustand: coupleId === null"],
        new: true,
      },
      {
        name: "Empty State Design",
        status: "new",
        priority: "P1",
        description: "Every page needs a 0-state.",
        refined: "No data yet → warm, illustrated empty states with a clear action. 'No mood history yet — log your first mood!' Not just a blank page or generic 'No results'.",
        endpoints: ["N/A — UI pattern"],
        new: true,
      },
      {
        name: "Milestone Celebrations",
        status: "new",
        priority: "P1",
        description: "Celebrate relationship achievements.",
        refined: "Trigger confetti/animation on: first question answered, first pairing, 7-day streak, 30-day streak, first challenge completed, 1 month anniversary in app. Feels earned.",
        endpoints: ["Client-computed"],
        new: true,
      },
    ],
  },
];

const priorityColors = {
  P0: { bg: "#FFF0F0", text: "#C0392B", label: "Critical" },
  P1: { bg: "#FFF8E1", text: "#E67E22", label: "High" },
  P2: { bg: "#E8F5E9", text: "#27AE60", label: "Nice to Have" },
};

const statusConfig = {
  existing: { label: "From Brief", color: "#6B7280" },
  new: { label: "Added", color: "#7C3AED" },
};

export default function CoupleAppFeatures() {
  const [activeSection, setActiveSection] = useState("auth");
  const [filter, setFilter] = useState("all");

  const activeDomain = features.find((f) => f.id === activeSection);

  const totalFeatures = features.reduce((a, d) => a + d.features.length, 0);
  const newFeatures = features.reduce(
    (a, d) => a + d.features.filter((f) => f.new).length,
    0
  );
  const existingFeatures = totalFeatures - newFeatures;

  const filteredFeatures =
    filter === "all"
      ? activeDomain?.features
      : filter === "new"
      ? activeDomain?.features.filter((f) => f.new)
      : activeDomain?.features.filter((f) => !f.new);

  return (
    <div
      style={{
        fontFamily: "'Georgia', serif",
        background: "#FAFAF8",
        minHeight: "100vh",
        color: "#1A1A2E",
      }}
    >
      {/* Header */}
      <div
        style={{
          background: "linear-gradient(135deg, #1A1A2E 0%, #2D1B69 50%, #1A1A2E 100%)",
          padding: "48px 40px 36px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -60,
            right: -60,
            width: 240,
            height: 240,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.03)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -40,
            left: "30%",
            width: 160,
            height: 160,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.02)",
          }}
        />
        <div style={{ position: "relative", maxWidth: 960, margin: "0 auto" }}>
          <div
            style={{
              fontSize: 13,
              letterSpacing: 3,
              color: "rgba(255,255,255,0.5)",
              textTransform: "uppercase",
              marginBottom: 12,
              fontFamily: "'Georgia', serif",
            }}
          >
            Feature Analysis & Refinement
          </div>
          <h1
            style={{
              fontSize: 42,
              fontWeight: 400,
              color: "#FFFFFF",
              margin: "0 0 8px",
              fontFamily: "'Georgia', serif",
              letterSpacing: -0.5,
            }}
          >
            Couple App ✦ Product Specification
          </h1>
          <p
            style={{
              fontSize: 16,
              color: "rgba(255,255,255,0.55)",
              margin: "0 0 32px",
              lineHeight: 1.5,
            }}
          >
            Complete feature analysis — original brief dissected, refined, and expanded
          </p>

          {/* Stats */}
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            {[
              { label: "Total Features", value: totalFeatures, color: "#A78BFA" },
              { label: "From Original Brief", value: existingFeatures, color: "#6EE7B7" },
              { label: "New Additions", value: newFeatures, color: "#FCA5A5" },
              { label: "Domains", value: features.length, color: "#FDE68A" },
            ].map((stat) => (
              <div
                key={stat.label}
                style={{
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 12,
                  padding: "12px 20px",
                  minWidth: 120,
                }}
              >
                <div
                  style={{
                    fontSize: 28,
                    fontWeight: 700,
                    color: stat.color,
                    fontFamily: "monospace",
                  }}
                >
                  {stat.value}
                </div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", marginTop: 2 }}>
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          padding: "32px 24px",
          display: "grid",
          gridTemplateColumns: "220px 1fr",
          gap: 24,
          alignItems: "start",
        }}
      >
        {/* Sidebar */}
        <div
          style={{
            background: "#FFFFFF",
            borderRadius: 16,
            border: "1px solid #E8E8E8",
            padding: 12,
            position: "sticky",
            top: 24,
          }}
        >
          <div
            style={{
              fontSize: 11,
              letterSpacing: 2,
              color: "#9CA3AF",
              textTransform: "uppercase",
              padding: "4px 8px 10px",
              fontFamily: "Georgia, serif",
            }}
          >
            Domains
          </div>
          {features.map((domain) => (
            <button
              key={domain.id}
              onClick={() => setActiveSection(domain.id)}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "10px 12px",
                borderRadius: 10,
                border: "none",
                cursor: "pointer",
                background:
                  activeSection === domain.id ? domain.color : "transparent",
                transition: "background 0.15s",
                marginBottom: 2,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 16 }}>{domain.icon}</span>
                <div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: activeSection === domain.id ? 600 : 400,
                      color: activeSection === domain.id ? domain.accent : "#374151",
                      lineHeight: 1.3,
                    }}
                  >
                    {domain.domain}
                  </div>
                  <div style={{ fontSize: 11, color: "#9CA3AF" }}>
                    {domain.features.length} features
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Main Content */}
        <div>
          {activeDomain && (
            <>
              {/* Domain Header */}
              <div
                style={{
                  background: activeDomain.color,
                  borderRadius: 16,
                  padding: "24px 28px",
                  marginBottom: 16,
                  border: `1px solid ${activeDomain.accent}20`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                  <span style={{ fontSize: 32 }}>{activeDomain.icon}</span>
                  <h2
                    style={{
                      fontSize: 26,
                      fontWeight: 400,
                      margin: 0,
                      color: activeDomain.accent,
                      fontFamily: "Georgia, serif",
                    }}
                  >
                    {activeDomain.domain}
                  </h2>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {["all", "existing", "new"].map((f) => (
                    <button
                      key={f}
                      onClick={() => setFilter(f)}
                      style={{
                        padding: "4px 14px",
                        borderRadius: 20,
                        border: `1px solid ${activeDomain.accent}40`,
                        background: filter === f ? activeDomain.accent : "white",
                        color: filter === f ? "white" : activeDomain.accent,
                        fontSize: 12,
                        cursor: "pointer",
                        fontFamily: "Georgia, serif",
                        letterSpacing: 0.5,
                      }}
                    >
                      {f === "all" ? "All" : f === "existing" ? "From Brief" : "✦ New"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Feature Cards */}
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {filteredFeatures?.map((feature, i) => (
                  <FeatureCard
                    key={i}
                    feature={feature}
                    accent={activeDomain.accent}
                    color={activeDomain.color}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Legend */}
      <div
        style={{
          maxWidth: 1100,
          margin: "0 auto 40px",
          padding: "0 24px",
          display: "flex",
          gap: 20,
          flexWrap: "wrap",
          fontSize: 12,
          color: "#6B7280",
        }}
      >
        <span style={{ fontFamily: "Georgia, serif", letterSpacing: 1 }}>LEGEND:</span>
        {Object.entries(priorityColors).map(([p, v]) => (
          <span
            key={p}
            style={{
              background: v.bg,
              color: v.text,
              padding: "2px 10px",
              borderRadius: 10,
              fontWeight: 600,
            }}
          >
            {p} — {v.label}
          </span>
        ))}
        <span style={{ background: "#F3E8FF", color: "#7C3AED", padding: "2px 10px", borderRadius: 10 }}>
          ✦ New Feature Added
        </span>
      </div>
    </div>
  );
}

function FeatureCard({ feature, accent, color }) {
  const [expanded, setExpanded] = useState(false);
  const priority = priorityColors[feature.priority];

  return (
    <div
      style={{
        background: "#FFFFFF",
        borderRadius: 14,
        border: "1px solid #EDEDED",
        overflow: "hidden",
        transition: "box-shadow 0.2s",
        boxShadow: expanded ? "0 4px 20px rgba(0,0,0,0.08)" : "none",
      }}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          width: "100%",
          textAlign: "left",
          padding: "16px 20px",
          background: "transparent",
          border: "none",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        {/* Priority badge */}
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            background: priority.bg,
            color: priority.text,
            padding: "2px 8px",
            borderRadius: 6,
            minWidth: 28,
            textAlign: "center",
            fontFamily: "monospace",
          }}
        >
          {feature.priority}
        </span>

        {/* Name */}
        <div style={{ flex: 1 }}>
          <span
            style={{
              fontSize: 15,
              fontWeight: 500,
              color: "#1A1A2E",
              fontFamily: "Georgia, serif",
            }}
          >
            {feature.name}
          </span>
          {!expanded && (
            <span
              style={{
                fontSize: 13,
                color: "#9CA3AF",
                marginLeft: 8,
              }}
            >
              — {feature.description}
            </span>
          )}
        </div>

        {/* Tags */}
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {feature.new && (
            <span
              style={{
                fontSize: 11,
                background: "#F3E8FF",
                color: "#7C3AED",
                padding: "2px 8px",
                borderRadius: 10,
                fontWeight: 600,
              }}
            >
              ✦ New
            </span>
          )}
          <span
            style={{
              fontSize: 16,
              color: "#9CA3AF",
              transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.2s",
              display: "inline-block",
            }}
          >
            ↓
          </span>
        </div>
      </button>

      {expanded && (
        <div
          style={{
            padding: "0 20px 20px",
            borderTop: `1px solid ${color}`,
          }}
        >
          <div style={{ paddingTop: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            {/* Original */}
            <div
              style={{
                background: "#F9FAFB",
                borderRadius: 10,
                padding: 14,
                border: "1px solid #E5E7EB",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  letterSpacing: 1.5,
                  color: "#9CA3AF",
                  textTransform: "uppercase",
                  marginBottom: 8,
                  fontFamily: "Georgia, serif",
                }}
              >
                Original Brief
              </div>
              <p style={{ fontSize: 13, color: "#374151", margin: 0, lineHeight: 1.6 }}>
                {feature.description}
              </p>
            </div>

            {/* Refined */}
            <div
              style={{
                background: color + "40",
                borderRadius: 10,
                padding: 14,
                border: `1px solid ${accent}20`,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  letterSpacing: 1.5,
                  color: accent,
                  textTransform: "uppercase",
                  marginBottom: 8,
                  fontFamily: "Georgia, serif",
                }}
              >
                ✦ Refined Vision
              </div>
              <p style={{ fontSize: 13, color: "#1A1A2E", margin: 0, lineHeight: 1.6 }}>
                {feature.refined}
              </p>
            </div>
          </div>

          {/* Endpoints */}
          <div style={{ marginTop: 12 }}>
            <div
              style={{
                fontSize: 11,
                letterSpacing: 1.5,
                color: "#9CA3AF",
                textTransform: "uppercase",
                marginBottom: 6,
                fontFamily: "Georgia, serif",
              }}
            >
              API Endpoints
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {feature.endpoints.map((ep, i) => (
                <span
                  key={i}
                  style={{
                    fontSize: 11,
                    fontFamily: "monospace",
                    background: "#1A1A2E",
                    color: "#A78BFA",
                    padding: "3px 10px",
                    borderRadius: 6,
                  }}
                >
                  {ep}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
