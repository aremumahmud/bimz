"use client";

import { useState } from "react";

export default function ReviewForm({ token, name }: { token: string; name: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [displayName, setDisplayName] = useState(name);
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File | null | undefined) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    const fd = new FormData();
    fd.append("token", token);
    fd.append("file", file);
    const res = await fetch("/api/review/upload", { method: "POST", body: fd });
    const d = await res.json();
    setUploading(false);
    if (res.ok && d.url) setImageUrl(d.url);
    else setError(d.error || "Photo upload failed");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) { setError("Please choose a star rating."); return; }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/review/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, rating, body, name: displayName, imageUrl }),
    });
    const d = await res.json();
    setBusy(false);
    if (res.ok) setDone(true);
    else setError(d.error || "Couldn't submit — please try again.");
  };

  if (done) {
    return (
      <div className="prep-card prep-done">
        <div className="prep-done-ic">✓</div>
        <h2>Thank you!</h2>
        <p>Your review means the world to us.</p>
      </div>
    );
  }

  return (
    <form className="prep-card" onSubmit={submit}>
      <div className="prep-field">
        <span>Your rating</span>
        <div className="rv-stars" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              type="button"
              key={n}
              className={`rv-star ${(hover || rating) >= n ? "on" : ""}`}
              onMouseEnter={() => setHover(n)}
              onClick={() => setRating(n)}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
            >★</button>
          ))}
        </div>
      </div>
      <label className="prep-field"><span>Your name (as shown)</span><input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Optional" /></label>
      <label className="prep-field"><span>Tell us about your experience</span><textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="The fit, the feel, how it made you feel…" /></label>
      <div className="prep-field">
        <span>Add a photo (optional — shown with your review if we publish it)</span>
        <input type="file" accept="image/*" onChange={(e) => upload(e.target.files?.[0])} />
        {uploading ? <p className="prep-note">Uploading…</p> : null}
        {imageUrl ? <div className="prep-thumbs"><img src={imageUrl} alt="" /></div> : null}
      </div>
      {error ? <p className="prep-err">{error}</p> : null}
      <button type="submit" className="prep-submit" disabled={busy}>{busy ? "Sending…" : "Submit review"}</button>
    </form>
  );
}
