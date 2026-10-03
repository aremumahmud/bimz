# BIMZ Voice Assistant — Possibilities

A map of what we could build on top of the existing BIMZ AI assistant by adding a
voice layer. Grounded in what's already shipped — this is an I/O skin and a bit of
plumbing on top of a working action engine, not a rebuild.

---

## Why this is cheap to start

The hard, risky parts already exist:

- **Tool-calling assistant** (`lib/ai/assistant.ts`) with a READ / PROPOSE / ACTION split.
- **Grounded reads** — revenue, inventory, orders, consultations, tasks (never invents figures).
- **Approval-gated actions** — proposals carry `summary` / `before` / `after` / `params`; nothing writes until a human approves.
- **Working execute layer** (`/api/admin/ai/execute`) that genuinely writes to Shopify: inventory, product descriptions, discounts/sales.
- **Audit trail** via the `events` table.

Voice reuses all of this. The assistant doesn't change — we change how you talk to it
and where you approve.

---

## The core model: talk to propose, tap to approve

The safest and most powerful pattern we landed on:

```
Speak  →  assistant creates a proposal  →  approval card on your phone  →  tap Approve  →  writes to Shopify
          (voice readback confirms)         (authenticated session)         (/api/admin/ai/execute)
```

- **Voice** carries input + spoken readback — never the privilege to execute.
- **The phone screen** is a logged-in staff session, so Approve stays gated exactly as today.
- Works whether voice is **in-app press-to-talk** or an actual **phone call** — the approval just lands on the app screen either way.

One piece of plumbing enables this: **persist proposals server-side** (we already have an
`approvals` table + Supabase Realtime) so a proposal spoken on one surface can be approved
on another, live.

---

## Capability tiers (ship in this order)

### Tier 0 — Read-only voice (safe, high daily value, days of work)
Hands-free answers while you're doing hair, driving, or away from the desk.

- "What did we make this week?" / "…this month, medical only?"
- "What's low on stock right now?"
- "What consultations do I have today? Tomorrow?"
- "What needs my attention?" (tasks, overdue follow-ups, pending approvals)
- "How many orders are in progress, and where are they stuck?"
- "Read me the last review that came in."

Zero write risk. Reuses the READ tools verbatim.

### Tier 1 — Voice proposes, screen approves (the sweet spot)
Everything the assistant can already *do*, now initiated by voice:

- **Sales & discounts** — "Run a 20% Friday sale on all products till Sunday." → proposal → approve on phone.
- **Product descriptions** — "Rewrite the Lulu 22 description to emphasise the HD lace." → before/after card → approve.
- **Inventory** — "Add 10 to the Helena hand-sewn." → proposal → approve.
- **Supplier / customer messaging** — "Chase the three overdue suppliers." → drafts queued for approval, nothing sends.

Voice readback closes the loop: *"I've queued a 20% sale on all products through Sunday for your approval."*

### Tier 2 — Spoken confirmation for low-risk actions
For trivial, reversible changes, allow a verbal confirm ("say 'confirm'") with mandatory
readback + easy undo + audit. Reserve for things like a single stock bump — never for
pricing/sales/deletions without the screen.

### Tier 3 — Proactive & scheduled voice
The assistant reaches out, not just responds:

- Morning briefing (push + optional spoken): "3 consultations today, 2 suppliers overdue, 1 sale ending tonight."
- "A parcel was marked delivered — want me to draft the review request?" (already an event in the system)
- End-of-day recap; weekly revenue summary.

---

## Surfaces we could put it on

| Surface | Auth | Effort | Notes |
|---|---|---|---|
| **In-app press-to-talk** (admin PWA) | Existing session ✅ | Low | Best first build. Mic button on the BIMZ AI panel. |
| **Mobile approval screen** | Existing session ✅ | Low–med | Pending-approvals view, lights up via Realtime + push. |
| **Phone call (Twilio)** | Hard ⚠️ | High | Real number you can dial. Auth over a phone line is the sharp problem — needs caller-ID allowlist + spoken PIN (weak). Pair with app-screen approvals. |
| **Smart speaker / car** | Hard ⚠️ | High | Read-only is fine; actions must defer to the app screen. |

Recommendation: **in-app + mobile approval first.** Add telephony only if there's a real
away-from-screen need, and solve auth before any action capability over the phone.

---

## Customer-facing voice (a separate product, same engine)

Worth noting but scope it on its own:

- **Voice concierge** — "Help me pick a wig," "Book a consultation," "Where's my order?"
- Uses the same tool engine but a **different, tighter guardrail set** — customers get reads
  about *their own* data and booking actions, never admin/ops tools.
- The chat widget ("Ask Bimz") is the natural home; voice is an upgrade to it.
- Different build, different risk profile — don't blend it with the owner ops assistant.

---

## Technical options

**Speech-to-text (in):**
- Browser **Web Speech API** — free, zero infra, good enough for in-app; patchy cross-browser.
- **Whisper** (hosted/self) — accurate, costs per minute, works everywhere.

**Text-to-speech (out):**
- Browser `speechSynthesis` — free, robotic.
- Hosted TTS (ElevenLabs / OpenAI / Google) — natural, costs per character.

**Realtime path (richest UX):**
- **OpenAI Realtime** / **Gemini Live** — low-latency, barge-in, natural turn-taking, but a
  **stack change** (current text engine is Qwen/DashScope). Weigh only if latency really matters.

**Plumbing to add (regardless of STT/TTS choice):**
- Persist PROPOSE outputs to the `approvals` table (ACTION tools already do this).
- Supabase Realtime subscription on `approvals` → live approval cards.
- Optional Web Push ("1 action waiting for approval").

---

## Guardrails (must hold)

- Voice can **read** and **propose**; it must never **execute** a non-trivial action on its own.
- Every write still passes the approval gate and lands in `events` for audit.
- Destructive/outward actions (pricing, sales, deletions, customer/supplier sends) require the
  **visual** approve — a diff you can see, not just a phrase you heard.
- Mishearing is a first-class risk: always read back the parsed intent before anything commits.
- Easy undo wherever feasible.

---

## Suggested roadmap

1. **Tier 0 in-app** — press-to-talk, read-only. Reuse `runAssistant`. Ship it; learn how you actually use it.
2. **Persist proposals + Realtime + mobile approval screen** — unlocks Tier 1.
3. **Tier 1** — voice-initiated sales / descriptions / inventory / messaging, approved on the phone.
4. **Push notifications + proactive briefings** (Tier 3).
5. **Decide on telephony / realtime model** only once there's a proven hands-free-away-from-screen need.
6. **Customer voice concierge** — separate track, tighter guardrails, built off the "Ask Bimz" widget.

---

## Open questions to settle before building

- Who's the primary user — owner only, or multiple staff? (changes auth + per-user audit)
- How often are you genuinely away from a screen? (decides whether telephony is worth it)
- Latency tolerance — is press-to-talk fine, or do you want fluid realtime conversation?
- How much should it act proactively vs. only when asked?
