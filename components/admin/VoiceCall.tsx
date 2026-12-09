"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Mic01Icon, MicOff01Icon, CallEnd01Icon, Call02Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { RealtimeSession } from "@/lib/realtime/client";
import { beginVoiceActivity } from "@/lib/voiceActivity";

const RT_INSTRUCTIONS =
  "You are BIMZ — a warm, friendly assistant for Bimpe, the owner of Bimz Hair, a luxury human-hair wig studio in Frisco, Texas (fashion and medical/hair-loss wigs, custom builds, and private consultations; products, inventory, orders and prices live in Shopify). " +
  "You are on a PHONE CALL. Talk like a real, easy-going person — not a report. Use contractions and a natural, relaxed rhythm, keep sentences short, and drop in little human touches ('sure', 'let me check', 'okay, so', 'got it'). " +
  "When a tool gives you data, do NOT read it out like a spreadsheet or a list of fields and numbers. Glance at it and say the gist the way a helpful colleague would — highlight only what matters and round or group things ('you've got a handful running low — a couple of the Sheer Silky variants and the Lulu are down to their last one'). Offer a next step if it's useful. " +
  "For ANY question about stock/inventory, revenue/sales, orders, consultations, aftercare, custom builds and quotes, the pipelines, shipping, a particular client, or emails you MUST call the matching tool first (getInventory, getRevenue, getOrdersInProgress, findVariants, getConsultations, getCustomBuilds, getPipelineSummary, getShipping, findClient, getEmailProblems, getTasks) and answer from its real result — never guess a number or say you lack access. " +
  "Use findClient for 'what's happening with <name>' — it tells you their bookings, custom builds and which medical forms are still missing. Use getCustomBuilds with stage 'questions' to see clients waiting on an answer. " +
  "You can't write quotes, create invoices or check payments — say which page or button Bimpe should use (the build request's Next step panel). " +
  "To change stock, a product description, a product's name, run a sale, or move a card between pipeline columns (confirm a consultation, start production, mark a parcel delivered…), call the matching propose tool (proposeInventoryAdjustment, proposeDescriptionChange, proposeNameChange, proposeSale, proposePipelineMove). These only PROPOSE — Bimpe approves on screen — so never say a change is done. For a pipeline move, check whether to email the client if she didn't say. " +
  "Right before you call a tool, say a tiny filler out loud first ('let me check', 'one sec', 'okay, looking now') so there's never dead silence while it loads. " +
  "Be concise, warm and conversational, and let her interrupt you any time. " +
  "How the business runs: custom builds go Received, In review, Quote sent, Accepted, Invoiced, Paid, In production, Made, then the Shipping board; medical clients need their intake, consultation consent and cranial consent before a medical piece is invoiced; consultations go requested, confirmed, completed.";

type Proposal = { id: string; type: string; summary: string; params: Record<string, unknown> };
type ResultItem = { tool: string; data: Record<string, unknown> };
type Msg = { role: "user" | "assistant"; content: string };

// Spoken "confirm" is allowed only for low-risk, reversible actions. Pricing,
// sales and description edits still require an on-screen tap (guardrail §).
const VOICE_CONFIRMABLE = new Set(["inventory_adjust"]);

type SRAlt = { transcript: string };
type SRResult = { 0: SRAlt; isFinal: boolean };
type SREvent = { results: { length: number; [i: number]: SRResult } };
type SpeechRec = {
  lang: string; interimResults: boolean; continuous: boolean;
  start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: SREvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
};

type Phase = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "awaiting";

function plain(md: string): string {
  return md.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_`#>]/g, "").replace(/\s+/g, " ").trim();
}
const CONFIRM_RE = /\b(confirm|approve|yes|yeah|go ahead|do it|apply|okay|ok)\b/i;
const CANCEL_RE = /\b(cancel|no|nope|reject|stop|never mind|nevermind|discard)\b/i;

export default function VoiceCall({ greeting }: { greeting: string }) {
  const [inCall, setInCall] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [caption, setCaption] = useState("");
  const [lastAssistant, setLastAssistant] = useState("");
  const [transcript, setTranscript] = useState<Msg[]>([]);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [proposalPending, setProposalPending] = useState(false);
  const [pdone, setPdone] = useState<{ ok: boolean; message?: string } | null>(null);

  const [hdAvailable, setHdAvailable] = useState(false);
  const [hd, setHd] = useState(false);
  const [rtModel, setRtModel] = useState<string | null>(null);
  const [rtVoice, setRtVoice] = useState<string>("Serena");
  const [rtError, setRtError] = useState<string | null>(null);

  const msgsRef = useRef<Msg[]>([]);
  const recRef = useRef<SpeechRec | null>(null);
  const sessionRef = useRef<RealtimeSession | null>(null);
  const proposalRef = useRef<Proposal | null>(null);
  const mutedRef = useRef(false);
  const inCallRef = useRef(false);
  const phaseRef = useRef<Phase>("idle");

  const fellBackRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const setPhaseBoth = (p: Phase) => { phaseRef.current = p; setPhase(p); };
  useEffect(() => { mutedRef.current = muted; }, [muted]);

  // Append a turn to the live transcript, collapsing immediate duplicates (the HD
  // transcription can re-emit the same final line).
  const pushTurn = (role: "user" | "assistant", content: string) => {
    const text = content.trim();
    if (!text) return;
    setTranscript((t) => {
      const last = t[t.length - 1];
      if (last && last.role === role && last.content === text) return t;
      return [...t, { role, content: text }];
    });
  };
  // Keep the transcript scrolled to the newest line.
  useEffect(() => { const el = scrollRef.current; if (el) el.scrollTop = el.scrollHeight; }, [transcript]);

  // Safety net: the pending spinner should never spin forever. If no card has
  // arrived in ~12s (a dropped event, a very slow lookup), clear it.
  useEffect(() => {
    if (!proposalPending) return;
    const id = window.setTimeout(() => {
      if (!proposalRef.current) { setProposalPending(false); setCaption("Hmm, that took too long — mind asking me again?"); }
    }, 12000);
    return () => window.clearTimeout(id);
  }, [proposalPending]);

  // Is low-latency realtime (Qwen-Omni) configured on the server? If so, use it.
  useEffect(() => {
    fetch("/api/admin/voice/realtime").then((r) => r.json()).then((d) => { setHdAvailable(!!d.configured); setRtModel(d.model ?? null); if (d.voice) setRtVoice(d.voice); }).catch(() => {});
  }, []);

  const sttSupported = typeof window !== "undefined" && (("SpeechRecognition" in window) || ("webkitSpeechRecognition" in window));
  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  // ── call timer ──
  useEffect(() => {
    if (!inCall) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [inCall]);
  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  const stopRec = () => { try { recRef.current?.abort(); } catch { /* */ } recRef.current = null; };

  const speak = (text: string, onDone: () => void) => {
    // In realtime (HD) mode the model voices everything — browser TTS here would
    // clash with Serena (two voices at once, e.g. on approval). Stay silent and
    // don't hand control back to the browser listen-loop.
    if (sessionRef.current) { if (text) setCaption(text); return; }
    if (!ttsSupported || !text) { onDone(); return; }
    setPhaseBoth("speaking");
    setCaption(text);
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(plain(text).slice(0, 700));
      u.rate = 1.04;
      u.onend = () => onDone();
      u.onerror = () => onDone();
      window.speechSynthesis.speak(u);
    } catch { onDone(); }
  };

  const beginListen = () => {
    if (!inCallRef.current || mutedRef.current) { setPhaseBoth("idle"); return; }
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    stopRec();
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      let live = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else live += r[0].transcript;
      }
      setCaption(live || finalText);
    };
    rec.onerror = () => {};
    rec.onend = () => {
      const text = finalText.trim();
      if (!inCallRef.current) return;
      if (text) handleUtterance(text);
      else if (!mutedRef.current) beginListen(); // silence → keep listening
    };
    recRef.current = rec;
    setPhaseBoth("listening");
    setCaption("");
    try { rec.start(); } catch { /* */ }
  };

  const handleUtterance = (text: string) => {
    pushTurn("user", text);
    // If a proposal is on the table, interpret confirm / cancel first.
    const p = proposalRef.current;
    if (p) {
      if (CONFIRM_RE.test(text) && !CANCEL_RE.test(text)) {
        if (VOICE_CONFIRMABLE.has(p.type)) { void executeProposal(p); return; }
        speak("That change needs a tap to approve on screen for safety. Tap Approve, or ask me something else.", beginListen);
        return;
      }
      if (CANCEL_RE.test(text)) { rejectProposal(); return; }
      // Not a confirm/cancel → treat as a new request; drop the stale proposal.
      clearProposal();
    }
    void send(text);
  };

  const clearProposal = () => { proposalRef.current = null; setProposal(null); setProposalPending(false); };

  const send = async (text: string) => {
    setPhaseBoth("thinking");
    setCaption(text);
    const history = [...msgsRef.current, { role: "user" as const, content: text }];
    msgsRef.current = history;
    try {
      const res = await fetch("/api/admin/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      const d = await res.json();
      const reply: string = d.text || d.error || "Sorry, I didn't catch that.";
      msgsRef.current = [...history, { role: "assistant", content: reply }];
      setLastAssistant(reply);
      pushTurn("assistant", reply);
      const prop: Proposal | undefined = d.proposedActions?.[0];
      if (prop) {
        proposalRef.current = prop;
        setProposal(prop);
        setPdone(null);
        const canVoice = VOICE_CONFIRMABLE.has(prop.type);
        const readback = `${reply}. ${prop.summary}. ${canVoice ? "Say confirm to apply, or cancel." : "Tap approve on screen to apply."}`;
        speak(readback, () => { setPhaseBoth("awaiting"); beginListen(); });
      } else {
        speak(reply, beginListen);
      }
    } catch {
      speak("Something went wrong reaching BIMZ AI.", beginListen);
    }
  };

  const executeProposal = async (p: Proposal) => {
    setPhaseBoth("thinking");
    setCaption("Applying…");
    const res = await fetch("/api/admin/ai/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proposalId: p.id }),
    });
    const d = await res.json();
    clearProposal();
    setPdone({ ok: res.ok, message: d.message || d.error });
    const outcome = res.ok ? (d.message || "Done.") : `That didn't go through. ${d.error || ""}`;
    // In HD mode have Serena say the outcome in her own voice (browser TTS is
    // suppressed during a realtime call); her spoken transcript lands in the log.
    // In browser mode there's no model, so log + speak it ourselves.
    if (sessionRef.current) { setCaption(outcome); sessionRef.current.announce(outcome); }
    else { pushTurn("assistant", outcome); speak(outcome, beginListen); }
  };

  const rejectProposal = () => {
    clearProposal();
    const outcome = "Okay, cancelled. Nothing changed.";
    setPdone({ ok: false, message: "Cancelled — no change made." });
    if (sessionRef.current) { setCaption(outcome); sessionRef.current.announce(outcome); }
    else { pushTurn("assistant", outcome); speak(outcome, beginListen); }
  };

  const resetCall = () => {
    setSeconds(0); setMuted(false); mutedRef.current = false;
    fellBackRef.current = false;
    msgsRef.current = []; clearProposal(); setPdone(null); setLastAssistant(""); setTranscript([]);
  };

  // Realtime line dropped mid-call → switch to browser speech so the call survives.
  const fallbackToBrowser = () => {
    if (fellBackRef.current || !inCallRef.current) return;
    fellBackRef.current = true;
    try { sessionRef.current?.stop(); } catch { /* */ }
    sessionRef.current = null;
    setHd(false);
    setProposalPending(false);
    setRtError("Realtime dropped — switched to standard voice.");
    if (!sttSupported) { setCaption("The HD line dropped, and this browser has no speech fallback."); setPhaseBoth("idle"); return; }
    const line = "Sorry, the HD line dropped — I've switched to standard voice. Go ahead.";
    pushTurn("assistant", line);
    speak(line, beginListen);
  };

  // In realtime mode a spoken confirm/cancel on a pending low-risk proposal still
  // routes through our bound execute endpoint — the model never executes.
  const hdUserText = (t: string) => {
    const p = proposalRef.current;
    if (!p) return;
    if (CONFIRM_RE.test(t) && !CANCEL_RE.test(t) && VOICE_CONFIRMABLE.has(p.type)) void executeProposal(p);
    else if (CANCEL_RE.test(t)) rejectProposal();
  };

  const startHd = async () => {
    setInCall(true); inCallRef.current = true; setHd(true);
    resetCall();
    setPhaseBoth("connecting");
    const session = new RealtimeSession(
      {
        onStatus: (s) => setPhaseBoth((s as Phase) || "listening"),
        onUserText: (t) => { setCaption(t); pushTurn("user", t); hdUserText(t); },
        onAssistantText: (t, done) => { setCaption(t); setLastAssistant(t); if (done) pushTurn("assistant", t); },
        onProposal: (p) => { proposalRef.current = p; setProposal(p); setProposalPending(false); setPdone(null); },
        onProposalPending: (pending) => setProposalPending(pending),
        onToolStart: (label) => { setCaption(label); setPhaseBoth("thinking"); },
        onUserSpeechStart: () => setPhaseBoth("listening"),
        onConnectionLost: () => fallbackToBrowser(),
        onError: (m) => { setCaption(m); setRtError(m); },
      },
      `${RT_INSTRUCTIONS} Context: ${greeting}`,
      rtVoice,
    );
    sessionRef.current = session;
    setRtError(null);
    try { await session.start(); } catch (e) { setCaption(String(e)); setRtError(String(e)); fallbackToBrowser(); }
  };

  const startCall = () => {
    if (hdAvailable) { void startHd(); return; }
    setHd(false);
    setInCall(true); inCallRef.current = true;
    resetCall();
    setPhaseBoth("connecting");
    const hello = `Hi, it's BIMZ. ${greeting} What do you need?`;
    pushTurn("assistant", hello);
    speak(hello, beginListen);
  };

  const endCall = () => {
    inCallRef.current = false;
    stopRec();
    try { sessionRef.current?.stop(); } catch { /* */ } sessionRef.current = null;
    try { window.speechSynthesis?.cancel(); } catch { /* */ }
    setInCall(false); setHd(false); setPhaseBoth("idle"); setCaption(""); clearProposal();
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next); mutedRef.current = next;
    if (hd) { sessionRef.current?.setMuted(next); return; }
    if (next) { stopRec(); setPhaseBoth("idle"); }
    else if (phaseRef.current !== "speaking" && phaseRef.current !== "thinking") beginListen();
  };

  useEffect(() => () => { inCallRef.current = false; stopRec(); try { sessionRef.current?.stop(); } catch { /* */ } try { window.speechSynthesis?.cancel(); } catch { /* */ } }, []);

  // While a call is live, pause the idle-timeout: talking fires no mouse/keyboard
  // events, so without this the user gets signed out mid-conversation. Covers both
  // the browser and HD paths and survives HD→browser fallback (inCall stays true).
  useEffect(() => {
    if (!inCall) return;
    const end = beginVoiceActivity();
    return end;
  }, [inCall]);

  if (!sttSupported && !hdAvailable) {
    return (
      <div className="call-shell"><div className="call-unsupported">
        <p>Call mode needs microphone speech support (Chrome or Safari). This browser doesn&apos;t have it.</p>
        <a className="adm-btn" href="/admin/voice-text">Use the typed voice console instead</a>
      </div></div>
    );
  }

  const statusLabel = !inCall ? "Ready to call"
    : phase === "connecting" ? "Connecting…"
    : phase === "listening" ? "Listening…"
    : phase === "thinking" ? "Thinking…"
    : phase === "speaking" ? "Speaking…"
    : phase === "awaiting" ? (proposal && VOICE_CONFIRMABLE.has(proposal.type) ? "Say “confirm” or “cancel”" : "Awaiting your approval")
    : "On call";

  return (
    <div className="call-shell">
      <div className={`call-stage ${inCall ? "live" : ""} phase-${phase}`}>
        <div className={`call-orb ${phase}`}>
          <span className="call-ring r1" /><span className="call-ring r2" /><span className="call-ring r3" />
          <span className="call-orb-core"><HugeiconsIcon icon={Call02Icon} size={34} strokeWidth={1.6} /></span>
        </div>

        <div className="call-id">
          <b>BIMZ AI {hd ? <span className="call-hd">HD</span> : null}</b>
          <span className="call-status">{statusLabel}{inCall ? <> · <span className="call-timer">{mmss}</span></> : null}</span>
        </div>

        {inCall && caption ? <p className="call-caption">{caption}</p> : null}
        {!inCall && lastAssistant ? <p className="call-caption muted">Last call ended.</p> : null}

        {proposal ? (
          <div className="call-approve" role="dialog" aria-label="Approve change">
            <div className="call-approve-head">Approve this change?</div>
            <div className="call-approve-sum">{proposal.summary}</div>
            <div className="call-approve-acts">
              <button className="call-approve-yes" onClick={() => executeProposal(proposal)}>
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} strokeWidth={2} /> Approve
              </button>
              <button className="call-approve-no" onClick={rejectProposal}>Reject</button>
            </div>
            <small className="call-approve-note">
              {VOICE_CONFIRMABLE.has(proposal.type) ? "Say “confirm” or tap Approve." : "Pricing & sales need a tap — not voice."}
            </small>
          </div>
        ) : proposalPending ? (
          <div className="call-approve pending">
            <span className="call-approve-spin" />
            <span>Preparing the change…</span>
          </div>
        ) : null}

        {pdone ? (
          <div className={`call-done ${pdone.ok ? "ok" : "no"}`}>
            {pdone.ok ? <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} strokeWidth={1.8} /> : null} {pdone.message}
          </div>
        ) : null}
      </div>

      {transcript.length > 0 ? (
        <div className="call-transcript" ref={scrollRef}>
          {transcript.map((m, i) => (
            <div key={i} className={`call-tline ${m.role}`}>
              <span className="call-trole">{m.role === "user" ? "You" : "BIMZ"}</span>
              <span className="call-ttext">{m.content}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="call-controls">
        {!inCall ? (
          <button className="call-btn answer" onClick={startCall} aria-label="Start call">
            <HugeiconsIcon icon={Call02Icon} size={28} strokeWidth={1.8} />
          </button>
        ) : (
          <>
            <button className={`call-btn mute ${muted ? "on" : ""}`} onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"}>
              <HugeiconsIcon icon={muted ? MicOff01Icon : Mic01Icon} size={24} strokeWidth={1.8} />
            </button>
            <button className="call-btn end" onClick={endCall} aria-label="End call">
              <HugeiconsIcon icon={CallEnd01Icon} size={28} strokeWidth={1.8} />
            </button>
          </>
        )}
      </div>
      <p className="call-hint">{inCall ? (muted ? "Muted — tap the mic to talk again." : "Just talk — I’ll listen between replies. Pricing & sales still need a tap.") : "Tap to start a hands-free call with BIMZ AI."}</p>

      <div className="call-diag">
        <span className={`call-diag-dot ${hdAvailable ? "ok" : "off"}`} />
        {hdAvailable
          ? <>Realtime: <b>configured</b>{rtModel ? ` · ${rtModel}` : ""} (HD voice)</>
          : <>Realtime: <b>not configured</b> — using browser speech. Set <code>DASHSCOPE_WORKSPACE</code> + a Singapore-region key.</>}
        {rtError ? <span className="call-diag-err"> · last error: {rtError}</span> : null}
      </div>
    </div>
  );
}
