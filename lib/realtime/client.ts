// Browser WebRTC client for Qwen-Omni-Realtime (DashScope). The SDP handshake is
// proxied through /api/admin/voice/realtime so the API key stays server-side.
// Audio flows peer-to-peer; events (transcripts, tool calls) ride a data channel.
// Written to the OpenAI-Realtime-compatible event schema that Qwen mirrors;
// unknown events are ignored, so schema drift degrades gracefully.

export type RealtimeHandlers = {
  onStatus?: (s: string) => void;
  onUserText?: (text: string) => void;
  onAssistantText?: (text: string, done: boolean) => void;
  onProposal?: (p: { id: string; type: string; summary: string; params: Record<string, unknown> }) => void;
  onProposalPending?: (pending: boolean) => void;
  onToolStart?: (label: string) => void;
  onToolResultSpoken?: (label: string) => void;
  onUserSpeechStart?: () => void;
  onConnectionLost?: () => void;
  onError?: (msg: string) => void;
};

type RTEvent = { type?: string; [k: string]: unknown };

export class RealtimeSession {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private mic: MediaStream | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private h: RealtimeHandlers;
  private instructions: string;
  private asstBuf = "";
  private pendingTools: unknown[] = [];
  private fnNames: Record<string, string> = {}; // call_id -> function name

  private voice: string;
  private stopped = false;

  constructor(handlers: RealtimeHandlers, instructions: string, voice = "Serena") {
    this.h = handlers;
    this.instructions = instructions;
    this.voice = voice;
  }

  // Attach handlers to a data channel (ours or the server's) and send the
  // session config (instructions + tools) the moment it opens.
  private wireChannel(ch: RTCDataChannel, log: (...a: unknown[]) => void) {
    ch.onopen = () => {
      log("data channel OPEN:", ch.label);
      this.dc = ch;
      // NOTE: do NOT send turn_detection here — the server rejects changing it
      // once audio is streaming, and a rejected session.update discards the whole
      // update (instructions + tools). Keep this minimal so it always applies.
      this.send({
        type: "session.update",
        session: {
          instructions: this.instructions,
          tools: this.pendingTools,
          tool_choice: "auto",
        },
      });
      log("sent session.update with", this.pendingTools.length, "tools");
      // Voice/prosody in a SEPARATE update — if the voice name is invalid the
      // server rejects only this one, leaving instructions + tools intact.
      // qwen3.8-omni uses session.audio.output.voice (not the older session.voice).
      if (this.voice) { this.send({ type: "session.update", session: { audio: { output: { voice: this.voice } } } }); log("requested voice:", this.voice); }
      this.h.onStatus?.("listening");
      // Greet first so the line isn't dead silence after connect. One short line.
      this.send({ type: "response.create", response: { instructions: "Greet Bimpe warmly in ONE short, friendly sentence and ask how you can help today. Keep it brief and natural." } });
    };
    ch.onclose = () => log("data channel CLOSED:", ch.label);
    ch.onerror = (e) => log("data channel ERROR:", ch.label, e);
    ch.onmessage = (e) => { try { void this.onEvent(JSON.parse(e.data) as RTEvent); } catch { log("non-JSON message:", e.data); } };
  }

  async start() {
    this.h.onStatus?.("connecting");
    // Pull the tool catalogue (same tools as the text assistant) and convert from
    // chat-completions shape {type,function:{...}} to the realtime/flattened shape
    // {type:"function", name, description, parameters} the session expects.
    let tools: unknown[] = [];
    try {
      const r = await fetch("/api/admin/voice/tool");
      if (r.ok) {
        const raw = ((await r.json()).tools ?? []) as { type?: string; function?: { name: string; description?: string; parameters?: unknown }; name?: string }[];
        tools = raw.map((t) =>
          t.function
            ? { type: "function", name: t.function.name, description: t.function.description, parameters: t.function.parameters }
            : t,
        );
      }
    } catch { /* tools optional */ }

    const pc = new RTCPeerConnection();
    this.pc = pc;
    this.pendingTools = tools;

    const log = (...a: unknown[]) => { try { console.log("[realtime]", ...a); } catch { /* */ } };
    pc.onconnectionstatechange = () => {
      log("pc.connectionState =", pc.connectionState);
      // A dropped/failed peer connection after we were live → tell the UI so it can
      // fall back to browser speech. Ignore states that happen during our own stop().
      if (!this.stopped && (pc.connectionState === "failed" || pc.connectionState === "disconnected")) this.h.onConnectionLost?.();
    };
    pc.oniceconnectionstatechange = () => {
      log("ice =", pc.iceConnectionState);
      if (!this.stopped && pc.iceConnectionState === "failed") this.h.onConnectionLost?.();
    };

    // Remote audio → hidden <audio> element.
    const audio = document.createElement("audio");
    audio.autoplay = true;
    this.audioEl = audio;
    pc.ontrack = (e) => { log("ontrack (audio)"); audio.srcObject = e.streams[0]; };

    // Mic in.
    this.mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const t of this.mic.getTracks()) pc.addTrack(t, this.mic);

    // Some providers accept a client-created data channel; others create their
    // own and we must adopt it. Wire both so whichever opens is used.
    const dc = pc.createDataChannel("oai-events");
    this.wireChannel(dc, log);
    pc.ondatachannel = (e) => { log("server opened data channel:", e.channel.label); this.wireChannel(e.channel, log); };

    // Offer → our proxy → answer.
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const res = await fetch("/api/admin/voice/realtime", {
      method: "POST",
      headers: { "Content-Type": "application/sdp" },
      body: offer.sdp ?? "",
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: `Handshake failed (${res.status})` }));
      this.h.onError?.(err.error || "Realtime handshake failed.");
      await this.stop();
      return;
    }
    const answer = await res.text();
    await pc.setRemoteDescription({ type: "answer", sdp: answer });
  }

  setMuted(muted: boolean) { this.mic?.getAudioTracks().forEach((t) => { t.enabled = !muted; }); }

  /** Have the model say a specific line in its own voice (e.g. an approval outcome
   *  that happened via an on-screen tap, which the model otherwise wouldn't know). */
  announce(text: string) {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return;
    this.send({ type: "response.create", response: { instructions: `Say this to Bimpe, warmly and naturally, as one short spoken sentence and nothing else: ${clean}` } });
  }

  private send(obj: RTEvent) { try { this.dc?.send(JSON.stringify(obj)); } catch { /* ignore */ } }

  private async onEvent(ev: RTEvent) {
    // Debug aid: log every event type so the exact schema is visible in the
    // browser console (helps confirm tool-call event names across providers).
    try { console.log("[realtime] event:", ev.type, ev.type?.includes("function") || ev.type === "error" ? ev : ""); } catch { /* */ }
    switch (ev.type) {
      case "input_audio_buffer.speech_started":
        this.h.onUserSpeechStart?.();
        this.h.onStatus?.("listening");
        break;
      case "conversation.item.input_audio_transcription.completed":
        if (typeof ev.transcript === "string") this.h.onUserText?.(ev.transcript);
        break;
      case "response.audio_transcript.delta":
        if (typeof ev.delta === "string") { this.asstBuf += ev.delta; this.h.onAssistantText?.(this.asstBuf, false); }
        break;
      case "response.audio_transcript.done":
        this.h.onAssistantText?.((ev.transcript as string) || this.asstBuf, true);
        this.asstBuf = "";
        break;
      case "response.output_item.added":
      case "conversation.item.created": {
        // A function-call item carries the tool NAME here (before the arguments
        // finish streaming), so stash it by call_id AND surface the pending UI NOW
        // — the moment the model commits to the action, while it's still talking —
        // instead of waiting for the arguments to finish.
        const item = ev.item as { type?: string; name?: string; call_id?: string } | undefined;
        if (item?.type === "function_call" && item.name) {
          if (item.call_id) this.fnNames[item.call_id] = item.name;
          if (item.name.startsWith("propose")) this.h.onProposalPending?.(true);
          else this.h.onToolStart?.("Checking…");
        }
        break;
      }
      case "response.created":
        this.h.onStatus?.("speaking");
        break;
      case "response.done":
        this.h.onStatus?.("listening");
        break;
      case "response.function_call_arguments.done":
        await this.handleToolCall(ev);
        break;
      case "error":
        this.h.onError?.(String((ev.error as { message?: string })?.message || "Realtime error"));
        break;
      default:
        break; // ignore unknown events
    }
  }

  // The model asked to run a tool → execute via our bridge (grounded reads /
  // bound proposals), then feed the result back so it can keep talking.
  private async handleToolCall(ev: RTEvent) {
    const callId = (ev.call_id as string) || (ev.id as string) || "";
    // The …arguments.done event has no name; it was captured on item.added.
    const name = (ev.name as string) || this.fnNames[callId] || "";
    let args: Record<string, unknown> = {};
    try { args = JSON.parse((ev.arguments as string) || "{}"); } catch { /* */ }

    // Fallback: ensure the pending UI is up even if output_item.added didn't carry
    // the name (surfaced earlier there, while the model was still talking).
    if (name.startsWith("propose")) this.h.onProposalPending?.(true);
    else this.h.onToolStart?.("Checking…");

    let output: unknown = { error: "tool failed" };
    try {
      const r = await fetch("/api/admin/voice/tool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, args }),
      });
      const d = await r.json();
      if (d.kind === "proposal" && d.proposal) {
        this.h.onProposal?.(d.proposal);
        output = { proposed: true, summary: d.proposal.summary, note: "Shown to the user for approval — do not assume it is applied." };
      } else {
        // No card to show (ambiguous match, nothing to change, or an error) — clear
        // the spinner so it doesn't hang while the model asks a follow-up question.
        if (name.startsWith("propose")) this.h.onProposalPending?.(false);
        output = d.data ?? d;
      }
    } catch (e) {
      if (name.startsWith("propose")) this.h.onProposalPending?.(false);
      output = { error: String(e) };
    }

    // Return the tool result to the model and let it respond.
    this.send({ type: "conversation.item.create", item: { type: "function_call_output", call_id: callId, output: JSON.stringify(output) } });
    this.send({ type: "response.create" });
  }

  async stop() {
    this.stopped = true; // suppress connection-lost callbacks from our own teardown
    try { this.dc?.close(); } catch { /* */ }
    try { this.pc?.getSenders().forEach((s) => s.track?.stop()); } catch { /* */ }
    try { this.mic?.getTracks().forEach((t) => t.stop()); } catch { /* */ }
    try { this.pc?.close(); } catch { /* */ }
    if (this.audioEl) { this.audioEl.srcObject = null; this.audioEl = null; }
    this.pc = null; this.dc = null; this.mic = null;
  }
}
