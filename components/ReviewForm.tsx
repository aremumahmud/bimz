"use client";

import { useState } from "react";

export default function ReviewForm({ token, name }: { token: string; name: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [displayName, setDisplayName] = useState(name);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) { setError("Please choose a star rating."); return; }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/review/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, rating, body, name: displayName }),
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
      {error ? <p className="prep-err">{error}</p> : null}
      <button type="submit" className="prep-submit" disabled={busy}>{busy ? "Sending…" : "Submit review"}</button>
    </form>
  );
}
