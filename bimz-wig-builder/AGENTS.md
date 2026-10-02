<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
/intake — the full Pre-Consultation Intake Form (6 steps: About you → Goal → Hair today & scalp → Experience & style → Budget & paying → Before you send), with the sensitive sections optional, conditional health-use consent, privacy acknowledgment, and links out to the policies. (IntakeView)
/consent — Consultation & Fitting Consent (read + sign, name pre-filled, guardian field if under 18).
/photo-authorization — Part A (private fitting photos) + Part B (public sharing), both optional.
/insurance-billing — only if billing a plan (plan/member/DOB + authorization), name/DOB carried over.
/authorization — Health Information Disclosure (optional).
/check-in — the automated Five-Day Check-In survey (greets you by your saved name).
/policies/privacy, /policies/insurance-guide, /policies/returns — the readable statements (policyDocs.ts).
/policies — a hub listing all forms + statements, explaining "you only enter your details once."
Wiring
Reusable form primitives (Fields.tsx) with a "carried over" chip.
Links added: footer ("Documents & policies", "Privacy & Returns"), drawer ("Documents & policies", "Pre-Consultation Intake", "Insurance & Payment Guide"), the intake's payment step → insurance guide/billing, and booking → intake.
Logic guards match the docs: required vs optional, "prefer to discuss" everywhere, health-use consent only shown if health answers were given, billing form only surfaced if paying via insurance/Medicaid.
Verified: all 10 routes 200, the full intake + policy content render, footer/drawer link through, and next build passes (69 routes) with no errors.

Try it: http://localhost:3939/intake (sign in first to see name/email pre-filled), or start at /booking → enter details once → they appear pre-filled in the intake and forms. The hub is at /policies.

Note: these are the DRAFT documents from your doc, forms/ set (I kept the "draft — for review" flagging), condensed for the web; the TO CONFIRM items (phone number, studio address, Medicaid specifics, effective dates) are left as-is pending Bimz's sign-off. Want me to surface the consent/photo forms automatically at the right moment in the booking flow (e.g. present consent before confirming a medical consultation)?

