"use client";

import type { ReactNode } from "react";

export function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="ff">
      <span className="ff-label">
        {label} {required ? <em className="ff-req">required</em> : null}
      </span>
      {hint ? <span className="ff-hint">{hint}</span> : null}
      {children}
    </label>
  );
}

export function TextInput({ value, onChange, placeholder, type = "text" }: { value?: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return <input className="ff-input" type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
}

export function TextArea({ value, onChange, placeholder, rows = 3 }: { value?: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return <textarea className="ff-input" rows={rows} value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
}

export function RadioRow({ options, value, onChange }: { options: string[]; value?: string; onChange: (v: string) => void }) {
  return (
    <div className="ff-opts">
      {options.map((o) => (
        <button type="button" key={o} className={`ff-opt${value === o ? " on" : ""}`} onClick={() => onChange(o)} aria-pressed={value === o}>
          <span className="ff-radio" />
          {o}
        </button>
      ))}
    </div>
  );
}

export function CheckRow({ options, value = [], onChange, max }: { options: string[]; value?: string[]; onChange: (v: string[]) => void; max?: number }) {
  const toggle = (o: string) => {
    if (value.includes(o)) onChange(value.filter((v) => v !== o));
    else if (!max || value.length < max) onChange([...value, o]);
  };
  return (
    <div className="ff-opts">
      {options.map((o) => (
        <button type="button" key={o} className={`ff-opt check${value.includes(o) ? " on" : ""}`} onClick={() => toggle(o)} aria-pressed={value.includes(o)}>
          <span className="ff-check" />
          {o}
        </button>
      ))}
    </div>
  );
}

export function Consent({ checked, onChange, children }: { checked?: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className={`ff-consent${checked ? " on" : ""}`}>
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

/** A read-only "we already have this" chip — shows a value carried over from another step. */
export function Carried({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="ff-carried">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
