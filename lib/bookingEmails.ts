import "server-only";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";
import { whereLine } from "@/lib/studioTypes";

/* Consultation emails: a confirmation to the client (with a private
   "change your time" link) and a notice to the Bimz inbox. Sent for new
   bookings and for moved ones. Best-effort: a failed email never undoes a
   saved booking (every send is logged by sendEmail). */

const BIMZ_INBOX = process.env.BIMZ_REQUESTS_EMAIL || "hello@bimzhair.com";

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type BookingEmail = {
  kind: "booked" | "moved";
  bookingId: string;
  name: string;
  email: string;
  phone?: string | null;
  note?: string | null;
  appointmentType?: string | null;
  /** "Where" line, from the booked studio (lib/studioTypes whereLine). */
  where?: string | null;
  when?: string | null;
  previousWhen?: string | null;
  isMedical?: boolean;
  isGuest: boolean;
  manageLink: string;
  /** present for aftercare / maintenance visits */
  aftercare?: { need: string | null; piece: string | null } | null;
};

export async function sendBookingEmails(b: BookingEmail): Promise<void> {
  const first = esc((b.name || "").trim().split(" ")[0] || "there");
  const where = b.where || whereLine({ virtual: /virtual|online|video/i.test(b.appointmentType || "") });
  const moved = b.kind === "moved";
  const ac = b.aftercare ?? null;
  const what = ac ? "aftercare visit" : "consultation";
  const rows = [
    ["Type", b.appointmentType || "To confirm"],
    ["When", b.when || "To be confirmed"],
    ["Where", where],
    ...(moved && b.previousWhen ? [["Previously", b.previousWhen]] : []),
    ...(ac?.need ? [["Help with", ac.need]] : []),
    ...(ac?.piece ? [["Piece (order)", ac.piece]] : []),
  ];
  const table = `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:6px 0 4px">${rows
    .map(([k, v]) => `<tr><td style="padding:7px 10px 7px 0;border-bottom:1px solid #eee;color:#8a8392;width:32%">${esc(k)}</td><td style="padding:7px 0;border-bottom:1px solid #eee;font-weight:bold">${esc(v)}</td></tr>`)
    .join("")}</table>`;
  const button = (href: string, label: string) =>
    `<p style="margin:20px 0 6px"><a href="${esc(href)}" style="display:inline-block;background:#1B0E17;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:14px;font-weight:bold">${esc(label)}</a></p>`;

  // 1) Client confirmation
  await sendEmail({
    to: b.email,
    kind: moved ? "booking_moved" : "booking_confirmation",
    ref: { bookingId: b.bookingId },
    subject: moved ? `Your Bimz ${what} has been moved` : `Your Bimz ${what} request`,
    html: emailShell(
      moved ? `All changed, ${first}.` : `Thank you, ${first}.`,
      `<p>${moved ? `Your ${what} has been moved. Here are the new details:` : `We've received your ${what} request. Here are the details:`}</p>
       ${table}
       <p style="margin-top:14px">We'll be in touch to confirm${b.when ? "" : " a time"}. It's free, private and unhurried, with no obligation to decide that day.</p>
       ${button(b.manageLink, "Change your time")}
       <p style="font-size:13px;color:#9a93a3">This link is private to you — please don't forward it.${b.isGuest ? " Create a Bimz account with this email address and your consultation will also appear in My Bimz." : ""}</p>
       <p style="font-size:13px;color:#9a93a3">Need to cancel or have a question? Reply to this email or call +1 (832) 359-9658.</p>`,
    ),
  });

  // 2) Bimz inbox notice (reply goes to the client)
  await sendEmail({
    to: BIMZ_INBOX,
    replyTo: b.email,
    kind: moved ? "booking_moved_staff" : "booking_staff",
    ref: { bookingId: b.bookingId },
    subject: `${moved ? (ac ? "Aftercare visit moved" : "Consultation moved") : ac ? "New aftercare visit" : "New consultation request"} — ${b.name}${b.when ? ` · ${b.when}` : ""}`,
    html: emailShell(
      moved ? (ac ? "Aftercare visit moved" : "Consultation moved") : ac ? "New aftercare visit" : "New consultation request",
      `<p><b>${esc(b.name)}</b> ${moved ? `moved their ${what}.` : `requested ${ac ? "an aftercare visit" : "a consultation"}.`}${b.isMedical ? " <b>Medical / hair-loss</b> focus." : ""}</p>
       ${table}
       <p style="margin:12px 0 0"><b>Contact</b><br/>${esc(b.email)}${b.phone ? `<br/>${esc(b.phone)}` : ""}<br/>${b.isGuest ? "Guest (no account yet)" : "Signed-in client"}</p>
       ${b.note ? `<p style="margin:12px 0 0"><b>Note from the client</b><br/>${esc(b.note)}</p>` : ""}
       <p style="margin-top:18px;font-size:13px;color:#8a8392">Confirm or update the status in Admin → Consultations.${moved ? " The previous booking has been cancelled automatically and its slot released." : ""}</p>`,
    ),
  });
}
