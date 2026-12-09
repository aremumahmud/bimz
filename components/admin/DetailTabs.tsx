"use client";

import { useEffect, useState } from "react";

/* Tabs for a detail page; panels are server-rendered and passed in. */
export default function DetailTabs({ tabs }: { tabs: { key: string; label: string; badge?: string | null; content: React.ReactNode }[] }) {
  const [on, setOn] = useState(tabs[0]?.key);
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (tabs.some((t) => t.key === h)) setOn(h);
  }, [tabs]);
  const pick = (k: string) => {
    setOn(k);
    window.history.replaceState(window.history.state, "", `#${k}`);
  };
  return (
    <div className="adm-dtabs">
      <div className="adm-dtabs-bar" role="tablist">
        {tabs.map((t) => (
          <button key={t.key} role="tab" id={`tab-${t.key}`} aria-selected={on === t.key} aria-controls={`panel-${t.key}`} className={on === t.key ? "on" : undefined} onClick={() => pick(t.key)}>
            {t.label}
            {t.badge ? <span className="adm-dtabs-badge">{t.badge}</span> : null}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.key} role="tabpanel" id={`panel-${t.key}`} aria-labelledby={`tab-${t.key}`} hidden={on !== t.key} className="adm-dtabs-panel">
          {t.content}
        </div>
      ))}
    </div>
  );
}
