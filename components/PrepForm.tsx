"use client";

import { useState } from "react";

export default function PrepForm({ token, name, email }: { token: string; name: string; email: string }) {
  const [form, setForm] = useState({
    fullName: name,
    email,
    phone: "",
    lookingFor: "",
    headMeasurement: "",
    sensitivities: "",
    notes: "",
  });
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    setError(null);
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append("token", token);
      fd.append("file", file);
      const res = await fetch("/api/prepare/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (res.ok && d.url) setImages((prev) => [...prev, d.url]);
      else setError(d.error || "Upload failed");
    }
    setUploading(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/prepare/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, responses: { ...form, images } }),
    });
    setBusy(false);
    if (res.ok) setDone(true);
    else setError("Couldn't submit — please try again.");
  };

  if (done) {
    return (
      <div className="prep-card prep-done">
        <div className="prep-done-ic">✓</div>
        <h2>Thank you — all received.</h2>
        <p>We&apos;ll review your details before your consultation. See you soon.</p>
      </div>
    );
  }

  return (
    <form className="prep-card" onSubmit={submit}>
      <div className="prep-grid">
        <label className="prep-field"><span>Full name</span><input value={form.fullName} onChange={set("fullName")} required /></label>
        <label className="prep-field"><span>Email</span><input type="email" value={form.email} onChange={set("email")} required /></label>
        <label className="prep-field"><span>Phone</span><input type="tel" value={form.phone} onChange={set("phone")} placeholder="For appointment updates" /></label>
        <label className="prep-field"><span>Head measurement (if known)</span><input value={form.headMeasurement} onChange={set("headMeasurement")} placeholder="e.g. 22 inches — optional" /></label>
      </div>

      <label className="prep-field"><span>What are you hoping for?</span><textarea rows={3} value={form.lookingFor} onChange={set("lookingFor")} placeholder="Style, length, colour, the feeling you're after…" /></label>
      <label className="prep-field"><span>Any sensitivities or things we should know?</span><textarea rows={2} value={form.sensitivities} onChange={set("sensitivities")} placeholder="Scalp sensitivity, allergies, timing — optional" /></label>
      <label className="prep-field"><span>Anything else?</span><textarea rows={2} value={form.notes} onChange={set("notes")} /></label>

      <div className="prep-field">
        <span>Photos (your current hair, inspiration, anything helpful)</span>
        <input type="file" accept="image/*" multiple onChange={(e) => upload(e.target.files)} />
        {uploading ? <p className="prep-note">Uploading…</p> : null}
        {images.length ? (
          <div className="prep-thumbs">
            {images.map((src) => <img key={src} src={src} alt="" />)}
          </div>
        ) : null}
      </div>

      {error ? <p className="prep-err">{error}</p> : null}
      <button type="submit" className="prep-submit" disabled={busy || uploading}>{busy ? "Sending…" : "Send my details"}</button>
      <p className="prep-note">Private &amp; secure. Used only to prepare your consultation.</p>
    </form>
  );
}
