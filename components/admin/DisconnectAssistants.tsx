"use client";

import { useState } from "react";

export default function DisconnectAssistants() {
  const [state, setState] = useState<"idle" | "busy" | "done" | "err">("idle");
  const go = async () => {
    if (!window.confirm("Sign every Claude/ChatGPT connection out of your account?")) return;
    setState("busy");
    const res = await fetch("/api/admin/mcp/revoke", { method: "POST" }).catch(() => null);
    setState(res?.ok ? "done" : "err");
  };
  return (
    <div className="bd-btns">
      <button type="button" className="adm-btn danger" disabled={state === "busy"} onClick={go}>{state === "busy" ? "Signing out…" : "Sign out all assistants"}</button>
      {state === "done" ? <span className="adm-saved">Done — every assistant is signed out.</span> : null}
      {state === "err" ? <span className="adm-muted" role="alert">Couldn&apos;t do that — try again.</span> : null}
    </div>
  );
}
