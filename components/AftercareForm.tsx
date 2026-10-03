"use client";

import { useState } from "react";

export default function AftercareForm({ token }: { token: string }) {
  const [sentiment, setSentiment] = useState<"good" | "issue" | null>(null);
  const [body, setBody] = useState("");
  const [optOut, setOptOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sentiment) { setError("Please choose how it's going."); return; }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/aftercare/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, sentiment, body, optOut }),
    });
    setBusy(false);
    if (res.ok) setDone(true);
    else setError("Couldn't submit — please try again.");
  };

  if (done) {
    return (
      <div className="prep-card prep-done">
        <div className="prep-done-ic">✓</div>
        <h2>Thank you.</h2>
        <p>{sentiment === "issue" ? "We're sorry to hear that — someone from the team will be in touch." : "So glad to hear it. We're always here if you need anything."}</p>
      </div>
    );
  }

  return (
    <form className="prep-card" onSubmit={submit}>
      <div className="prep-field">
        <span>How&apos;s it going?</span>
        <div className="ac-choices">
          <button type="button" className={`ac-choice ${sentiment === "good" ? "on" : ""}`} onClick={() => setSentiment("good")}>😊 All good</button>
          <button type="button" className={`ac-choice ${sentiment === "issue" ? "on" : ""}`} onClick={() => setSentiment("issue")}>😕 I have an issue</button>
        </div>
      </div>
      <label className="prep-field"><span>Anything you&apos;d like to tell us? {sentiment === "issue" ? "(what's wrong?)" : "(optional)"}</span><textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></label>
      <label className="ac-optout"><input type="checkbox" checked={optOut} onChange={(e) => setOptOut(e.target.checked)} /> No need to follow up again</label>
      {error ? <p className="prep-err">{error}</p> : null}
      <button type="submit" className="prep-submit" disabled={busy}>{busy ? "Sending…" : "Send"}</button>
    </form>
  );
}
