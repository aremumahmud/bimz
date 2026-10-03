"use client";

import { useState } from "react";

type Person = { id: string; email: string | null; full_name: string | null; role: string };

export default function SettingsForm({
  settings,
  people,
  isAdmin,
}: {
  settings: Record<string, unknown>;
  people: Person[];
  isAdmin: boolean;
}) {
  const biz = (settings.business as { name?: string; currency?: string; timezone?: string }) ?? {};
  const inv = (settings.inventory as { defaultThreshold?: number }) ?? {};
  const [name, setName] = useState(biz.name ?? "Bimz Hair");
  const [currency, setCurrency] = useState(biz.currency ?? "CAD");
  const [timezone, setTimezone] = useState(biz.timezone ?? "America/Chicago");
  const [threshold, setThreshold] = useState(String(inv.defaultThreshold ?? 5));
  const [roster, setRoster] = useState(people);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setSaved(false);
    const next = {
      ...settings,
      business: { name, currency, timezone },
      inventory: { ...(settings.inventory as object), defaultThreshold: Number(threshold) || 5 },
    };
    await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: next }),
    });
    setBusy(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const setRole = async (id: string, role: string) => {
    await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, role }),
    });
    setRoster((r) => r.map((p) => (p.id === id ? { ...p, role } : p)));
  };

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("staff");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  const invite = async () => {
    if (!inviteEmail.trim()) return;
    setInviting(true);
    setInviteLink(null);
    setInviteMsg(null);
    const res = await fetch("/api/admin/users/invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
    });
    const d = await res.json();
    setInviting(false);
    if (!res.ok) return setInviteMsg(d.error || "Invite failed");
    if (d.existed) setInviteMsg(`${inviteEmail} already had an account — role set to ${d.role}.`);
    else {
      setInviteLink(d.link);
      setInviteMsg(`Invited as ${d.role}. Share this link so they can set a password:`);
    }
    setInviteEmail("");
  };

  return (
    <>
      <div className="adm-card">
        <h2>Business</h2>
        <div className="adm-form">
          <label>Business name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>Currency
            <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {["CAD", "USD", "GBP", "EUR", "AUD", "NGN"].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>Timezone
            <select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              {[
                ["America/Chicago", "Central — Frisco (CT)"],
                ["America/New_York", "Eastern (ET)"],
                ["America/Denver", "Mountain (MT)"],
                ["America/Los_Angeles", "Pacific (PT)"],
                ["America/Toronto", "Toronto / Ontario"],
                ["Europe/London", "London (GMT/BST)"],
                ["UTC", "UTC"],
              ].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="adm-card">
        <h2>Inventory</h2>
        <div className="adm-form">
          <label>Default low-stock threshold<input type="number" min={0} value={threshold} onChange={(e) => setThreshold(e.target.value)} /></label>
        </div>
      </div>

      <div className="adm-card">
        <button type="button" className="adm-btn" onClick={save} disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </button>
        {saved ? <span className="adm-saved">Saved ✓</span> : null}
      </div>

      {isAdmin ? (
        <div className="adm-card">
          <h2>Invite staff</h2>
          <div className="adm-dispatch">
            <input type="email" placeholder="colleague@email.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} style={{ minWidth: 220 }} />
            <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
              <option value="staff">staff</option>
              <option value="admin">admin</option>
            </select>
            <button className="adm-btn" type="button" onClick={invite} disabled={inviting}>{inviting ? "Inviting…" : "Send invite"}</button>
          </div>
          {inviteMsg ? <p className="adm-note">{inviteMsg}</p> : null}
          {inviteLink ? <p className="adm-note" style={{ wordBreak: "break-all" }}><code>{inviteLink}</code></p> : null}
        </div>
      ) : null}

      <div className="adm-card">
        <h2>Users &amp; Permissions</h2>
        {!isAdmin ? (
          <p className="adm-empty">Only admins can change roles.</p>
        ) : (
          <table className="adm-table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead>
            <tbody>
              {roster.map((p) => (
                <tr key={p.id}>
                  <td>{p.full_name ?? "—"}</td>
                  <td>{p.email}</td>
                  <td><span className="adm-pill">{p.role}</span></td>
                  <td>
                    <select value={p.role} onChange={(e) => setRole(p.id, e.target.value)}>
                      <option value="customer">customer</option>
                      <option value="staff">staff</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
