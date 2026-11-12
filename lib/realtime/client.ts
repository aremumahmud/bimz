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
  onToolResultSpoken?: (label: string) => void;
  onUserSpeechStart?: () => void;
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

  constructor(handlers: RealtimeHandlers, instructions: string) {
    this.h = handlers;
    this.instructions = instructions;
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

    // Remote audio → hidden <audio> element.
    const audio = document.createElement("audio");
    audio.autoplay = true;
    this.audioEl = audio;
    pc.ontrack = (e) => { audio.srcObject = e.streams[0]; };

    // Mic in.
    this.mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const t of this.mic.getTracks()) pc.addTrack(t, this.mic);

    // Events channel.
    const dc = pc.createDataChannel("oai-events");
    this.dc = dc;
    dc.onopen = () => {
      this.send({
        type: "session.update",
        session: {
          instructions: this.instructions,
          modalities: ["audio", "text"],
          turn_detection: { type: "semantic_vad" },
          input_audio_transcription: { enabled: true },
          tools,
          tool_choice: "auto",
        },
      });
      this.h.onStatus?.("listening");
    };
    dc.onmessage = (e) => { try { void this.onEvent(JSON.parse(e.data) as RTEvent); } catch { /* ignore */ } };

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

  private send(obj: RTEvent) { try { this.dc?.send(JSON.stringify(obj)); } catch { /* ignore */ } }

  private async onEvent(ev: RTEvent) {
    // Debug aid: log every event type so the exact schema is visible in the
    // browser console (helps confirm tool-call event names across providers).
    try { console.debug("[realtime]", ev.type, ev.type?.includes("function") ? ev : ""); } catch { /* */ }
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
    const name = ev.name as string;
    const callId = (ev.call_id as string) || (ev.id as string) || "";
    let args: Record<string, unknown> = {};
    try { args = JSON.parse((ev.arguments as string) || "{}"); } catch { /* */ }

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
        output = d.data ?? d;
      }
    } catch (e) {
      output = { error: String(e) };
    }

    // Return the tool result to the model and let it respond.
    this.send({ type: "conversation.item.create", item: { type: "function_call_output", call_id: callId, output: JSON.stringify(output) } });
    this.send({ type: "response.create" });
  }

  async stop() {
    try { this.dc?.close(); } catch { /* */ }
    try { this.pc?.getSenders().forEach((s) => s.track?.stop()); } catch { /* */ }
    try { this.mic?.getTracks().forEach((t) => t.stop()); } catch { /* */ }
    try { this.pc?.close(); } catch { /* */ }
    if (this.audioEl) { this.audioEl.srcObject = null; this.audioEl = null; }
    this.pc = null; this.dc = null; this.mic = null;
  }
}
