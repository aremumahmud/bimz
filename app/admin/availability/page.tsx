"use client";

import { useEffect, useState } from "react";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TZ_OPTIONS = ["America/Chicago", "America/New_York", "America/Denver", "America/Los_Angeles", "America/Toronto", "Europe/London"];

type Win = { weekday: number; start_min: number; end_min: number };
type Blk = { day: string; reason?: string };
type Settings = { timezone: string; slot_minutes: number; lead_hours: number; max_advance_days: number };
type Preview = { date: string; label: string; slots: { iso: string; label: string }[] };

const toTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return (h || 0) * 60 + (m || 0); };

export default function AvailabilityPage() {
  const [settings, setSettings] = useState<Settings>({ timezone: "America/Chicago", slot_minutes: 60, lead_hours: 24, max_advance_days: 60 });
  const [windows, setWindows] = useState<Win[]>([]);
  const [blackouts, setBlackouts] = useState<Blk[]>([]);
  const [preview, setPreview] = useState<Preview[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch("/api/admin/availability");
    const d = await res.json();
    if (d.settings) setSettings(d.settings);
    setWindows((d.windows ?? []).map((w: Win) => ({ weekday: w.weekday, start_min: w.start_min, end_min: w.end_min })));
    setBlackouts((d.blackouts ?? []).map((b: Blk) => ({ day: b.day, reason: b.reason })));
    setPreview(d.preview ?? []);
    setLoading(false);
  };
  useEffect(() => { load().catch(() => setLoading(false)); }, []);

  const addWindow = (weekday: number) => setWindows((w) => [...w, { weekday, start_min: 600, end_min: 1020 }]);
  const setWindow = (idx: number, patch: Partial<Win>) => setWindows((w) => w.map((x, i) => (i === idx ? { ...x, ...patch } : x)));
  const removeWindow = (idx: number) => setWindows((w) => w.filter((_, i) => i !== idx));

  const addBlackout = () => setBlackouts((b) => [...b, { day: "", reason: "" }]);
  const setBlackout = (idx: number, patch: Partial<Blk>) => setBlackouts((b) => b.map((x, i) => (i === idx ? { ...x, ...patch } : x)));
  const removeBlackout = (idx: number) => setBlackouts((b) => b.filter((_, i) => i !== idx));

  const save = async () => {
    setBusy(true); setErr(null); setMsg(null);
    const badWin = windows.find((w) => w.end_min <= w.start_min);
    if (badWin) { setErr(`A ${DAYS[badWin.weekday]} window ends before it starts.`); setBusy(false); return; }
    try {
      const res = await fetch("/api/admin/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: { timezone: settings.timezone, slotMinutes: settings.slot_minutes, leadHours: settings.lead_hours, maxAdvanceDays: settings.max_advance_days },
          windows,
          blackouts: blackouts.filter((b) => /^\d{4}-\d{2}-\d{2}$/.test(b.day)),
        }),
      });
      const d = await res.json();
      if (!res.ok) { setErr(d.error || "Could not save."); setBusy(false); return; }
      setMsg("Saved. Availability updated for customers.");
      await load();
    } catch (e) { setErr(String(e)); }
    setBusy(false);
  };

  if (loading) return <div className="adm-page"><p className="adm-empty">Loading availability…</p></div>;

  return (
    <div className="adm-page">
      <header className="adm-head">
        <h1>Consultation Availability</h1>
        <p>Set your weekly hours and days off. Customers can only book open slots — taken times and anything inside your notice period disappear automatically.</p>
      </header>

      <section className="adm-report-group">
        <h2 className="adm-report-h">Weekly hours</h2>
        <p className="adm-note">Times are in your selected timezone. Add more than one window for split hours (e.g. morning and afternoon).</p>
        <div className="avail-week">
          {DAYS.map((name, wd) => {
            const dayWins = windows.map((w, i) => ({ w, i })).filter((x) => x.w.weekday === wd);
            return (
              <div className="avail-day" key={wd}>
                <div className="avail-day-head">
                  <b>{name}</b>
                  <button type="button" className="adm-btn ghost sm" onClick={() => addWindow(wd)}>+ Add hours</button>
                </div>
                {dayWins.length === 0 ? <span className="avail-closed">Closed</span> : null}
                {dayWins.map(({ w, i }) => (
                  <div className="avail-win" key={i}>
                    <input type="time" value={toTime(w.start_min)} onChange={(e) => setWindow(i, { start_min: toMin(e.target.value) })} />
                    <span>→</span>
                    <input type="time" value={toTime(w.end_min)} onChange={(e) => setWindow(i, { end_min: toMin(e.target.value) })} />
                    <button type="button" className="avail-rm" onClick={() => removeWindow(i)} aria-label="Remove">×</button>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <section className="adm-report-group">
        <h2 className="adm-report-h">Days off / blackout dates</h2>
        <p className="adm-note">Specific dates you&apos;re closed (holidays, travel). These override your weekly hours.</p>
        {blackouts.map((b, i) => (
          <div className="avail-blk" key={i}>
            <input type="date" value={b.day} onChange={(e) => setBlackout(i, { day: e.target.value })} />
            <input type="text" placeholder="Reason (optional)" value={b.reason ?? ""} onChange={(e) => setBlackout(i, { reason: e.target.value })} />
            <button type="button" className="avail-rm" onClick={() => removeBlackout(i)} aria-label="Remove">×</button>
          </div>
        ))}
        <button type="button" className="adm-btn ghost sm" onClick={addBlackout}>+ Add a day off</button>
      </section>

      <section className="adm-report-group">
        <h2 className="adm-report-h">Rules</h2>
        <div className="avail-settings">
          <label className="ff"><span className="ff-label">Timezone</span>
            <select value={settings.timezone} onChange={(e) => setSettings((s) => ({ ...s, timezone: e.target.value }))}>
              {(TZ_OPTIONS.includes(settings.timezone) ? TZ_OPTIONS : [settings.timezone, ...TZ_OPTIONS]).map((tz) => <option key={tz} value={tz}>{tz.replace(/_/g, " ")}</option>)}
            </select>
          </label>
          <label className="ff"><span className="ff-label">Appointment length (minutes)</span>
            <input type="number" min={5} max={480} step={5} value={settings.slot_minutes} onChange={(e) => setSettings((s) => ({ ...s, slot_minutes: Number(e.target.value) }))} />
          </label>
          <label className="ff"><span className="ff-label">Minimum notice (hours)</span>
            <input type="number" min={0} max={2160} value={settings.lead_hours} onChange={(e) => setSettings((s) => ({ ...s, lead_hours: Number(e.target.value) }))} />
          </label>
          <label className="ff"><span className="ff-label">Book up to (days ahead)</span>
            <input type="number" min={1} max={365} value={settings.max_advance_days} onChange={(e) => setSettings((s) => ({ ...s, max_advance_days: Number(e.target.value) }))} />
          </label>
        </div>
      </section>

      <div className="adm-form-actions">
        <button className="adm-btn" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save availability"}</button>
        {msg ? <span className="adm-note">{msg}</span> : null}
        {err ? <span className="prep-err">{err}</span> : null}
      </div>

      <section className="adm-report-group">
        <h2 className="adm-report-h">What customers see next</h2>
        {preview.length === 0 ? (
          <p className="adm-empty">No open slots in the booking window yet — add weekly hours above and save.</p>
        ) : (
          <div className="avail-preview">
            {preview.map((d) => (
              <div className="avail-pday" key={d.date}>
                <b>{d.label}</b>
                <span>{d.slots.length ? d.slots.map((s) => s.label).join(" · ") : "full"}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
