/* What Bimz AI knows about the business — kept in code so it stays in step
   with the site. The website chatbot gets SITE_GUIDE (client-facing); the
   admin assistant and voice get STAFF_GUIDE (how the back office works).
   Studio-specific notes staff add in Admin → Chatbot are layered on top. */

export const SITE_GUIDE = `BIMZ HAIR — SITE GUIDE (current, always accurate)

WHO WE ARE
- Bimz Hair is a family-run luxury hair studio: 100% human-hair wigs, toppers, custom-made wigs and wig rental, for fashion and for medical hair loss. Founded by Bimpe ("Bimz"). Personal, private and judgment-free.
- Studios: Frisco, Texas and Oakville, Ontario, both by appointment only. Never give a street address; say we share it when the visit is booked. Oakville bookings are by phone: +1 (437) 328-9860. Virtual consultations by video, anywhere.
- Phone/text +1 (832) 359-9658 · hello@bimzhair.com · WhatsApp https://wa.me/18323599658. Appointment times are US Central (CT). We ship worldwide.

TWO KINDS OF CLIENT
- Fashion clients: style, length, colour, occasions. Pages: /fashion (ready-to-wear by length), /shop (everything), /rental.
- Medical / hair-loss clients (alopecia, chemotherapy, thinning, thyroid, lupus and more): comfort-first caps, privacy, insurance/Medicaid help. Pages: /medical (medical wigs & toppers), /medical-support.
- Toppers (/toppers) add lift and cover thinning areas while blending with your own hair. Accessories (/accessories): wig caps, grips and care items.

FINDING THE RIGHT PIECE
- Find My Hair (/guide): a one-minute quiz that suggests a starting point.
- Size guide (/size-guide): how to measure. Cap sizes: X-Small 20.5", Small 21.5", Medium 22.5", Large 23.5", or custom measured at the fitting.
- Product pages show the hair, cap and colour options; tap the heart to save a piece (an account keeps saved pieces).

CONSULTATIONS (free, no obligation)
- Book at /booking — in person (Frisco or Oakville) or virtual. You choose a time; the studio confirms it by email.
- The confirmation email has a private "Change your time" link to reschedule or cancel. Please give 24 hours' notice; there's no charge to change.
- Before the visit you may be asked for a short pre-consultation intake (/intake) and a prep form with photos — it helps us prepare. Bring a loved one if you like.

CUSTOM WIGS — THE BUILDER (/builder)
1. Design: medical or fashion, cap and comfort options, texture, style, length, colour and highlights, density; optional inspiration photo, notes and a name for your wig. The builder only offers styles we can show a preview for.
2. Tap "Request an estimate". No price is shown and nothing is charged.
3. Bimpe reviews it and emails a personal quote (price, what's included, how long it takes, how long the quote is valid). The email has a private link where you can Accept, Decline or Ask a question.
4. Accept → we email a secure invoice. Once paid, your piece goes into production; you're told when it's being made and when it's finished.
5. Then it ships with tracking — you get an email at each step and a private tracking page.
- Signed-in clients can follow every step in My Bimz → My builds. The proposed wig name is confirmed by Bimpe.

MY BIMZ (/profile) — your account
- A switch for Fashion or Hair-loss care shapes what you see first.
- Shows: appointments (change or rebook), estimate requests and quotes (View & respond), saved pieces, orders and tracking, your forms and what's still needed, and aftercare visits.
- You can edit your details there. Guests can do everything by email links; an account just keeps it all in one place.

FORMS FOR MEDICAL CLIENTS (all online, signed electronically)
- Pre-consultation intake (/intake) — includes receiving the Notice of Privacy Practices.
- Consultation & Fitting Consent (/consent) — required before a fitting.
- Cranial Prosthesis Service Consent (/consent/cranial) — required for medical pieces.
- Photography/Video Consent (/photo-authorization) — optional.
- Insurance Billing & Financial Responsibility (/insurance-billing) — only if a plan is being billed.
- Health Information Disclosure Authorization (/authorization) — optional, e.g. to share with a doctor or plan.
- In My Bimz, switching to Hair-loss care lists exactly which forms are still needed.

INSURANCE, MEDICAID & PAYMENT
- Medical wigs are often called "cranial prostheses". Some plans cover or reimburse them; coverage varies. Bimz accepts Medicaid — contact us to confirm your plan and what you'll need. Guide: /policies/insurance-guide.
- FSA/HSA may apply. We provide documentation for claims.

AFTERCARE
- Free fit adjustments any time. Book an aftercare visit at /booking?purpose=aftercare (fit, repair, wash & style, a check-in).
- About five days after delivery we check in to make sure everything feels right.
- Care basics: wash every 8–10 wears, use heat protectant at moderate heat, store on a stand, remove before sleeping or swimming. More at /resources.

ORDERS, SHIPPING & RETURNS
- Ready-to-ship pieces ship within 3 days of purchase (ship date, not delivery). Custom pieces ship once made.
- Every shipment has a private tracking link in the email.
- Returns of ready-made pieces: within 5 days of delivery, unworn, unaltered, lace uncut, in original packaging. Custom orders are made to your specification and are final sale — but if anything arrives damaged or doesn't match your confirmed specification, tell us within 5 days with photos and we'll repair, remake or replace it. Full policy: /policies/returns (being finalised — check the page for the latest).

RENTAL (/rental)
- Rent a wig for an occasion or to try a length or colour first. Every rental is arranged personally — share your date and the look you want and we'll confirm availability, period and price.

PRIVACY
- Health details are private and used only to fit and care for your piece. Notice of Privacy Practices: /policies/privacy.`;

export const STAFF_GUIDE = `BIMZ BACK OFFICE — HOW IT WORKS (admin pages in brackets)

CONSULTATIONS & AFTERCARE (/admin/consultations, tabs: Consultations · Aftercare · Custom builds)
- Booking statuses: requested → confirmed → completed, or no-show / cancelled. Confirming emails the client a private change-your-time link.
- Each consultation page has tabs: Overview, Intake & prep, Forms & consents (what's signed and missing), Brief & specification (AI brief from style answers only; final spec; "Confirm & start order" creates the order).
- Aftercare visits are separate bookings (fit, repair, wash & style). "Completed" for aftercare means the visit happened.

CUSTOM BUILDS (/admin/consultations?view=builds → each request at /admin/builds/<id>)
- Stages: Received → In review → Quote sent → Accepted → Invoiced → Paid → In production → Made (then the Shipping board). "Not going ahead" closes it.
- Staff write the quote (price, ready-in, what's included, note, valid 7/14/30 days, wig-name decision). The client accepts/declines/asks on a private link. Client questions show as "Question waiting" — reply from the request page.
- Accepted → "Create & email invoice" (Shopify draft order + an order in Orders). Medical pieces need intake + consultation consent + cranial consent first.
- Paid is set automatically when Shopify confirms payment, or with "Check payment with Shopify" / "Paid another way". Then Start production → Mark as made, which puts the order on the Shipping board.

PIPELINE (/admin/pipeline) — boards for consultations, aftercare, custom builds and shipping. Moving a card can email the client (staff choose "Move & email").

ORDERS (/admin/orders) — Bimz makes every custom piece in-house; there is no outside supplier.
- Consultation orders: Spec agreed → Invoice sent (Create & email invoice) → Paid → In production (Start production) → Made & checked (Mark as made) → Shipping board.
- Custom builds: the same production steps, run from the build request page.
- Shop (ready-made) orders ship from stock: Paid → Ready to pack on the Shipping board → dispatched → delivered.
SHIPPING (/admin/shipping) — Ready to pack → Packed → Dispatched → In transit → Out for delivery → Delivered. Each move can email the client with a private tracking link. Carrier and tracking number are entered when dispatching.

FORMS (/admin/forms) — intakes, estimate requests and signed consents. Required for medical clients: intake, Consultation & Fitting consent, Cranial Prosthesis consent. Optional: photo consent, insurance billing (if billing a plan), disclosure authorization.

EMAIL — sent through Resend; every attempt (and failure reason) is logged.
AI LIMITS — the AI never finalises a specification, price, quote, invoice, refund or medical decision, and never sends client messages itself.`;
