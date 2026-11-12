import "server-only";

// Qwen-Omni-Realtime (DashScope) connection config. Reuses the existing DashScope
// key; needs the workspace id + a Singapore-region key. All server-side — the
// browser never sees the key (the SDP handshake is proxied).
export function realtimeConfig() {
  const key = process.env.QWEN_API_KEY || process.env.DASHSCOPE_API_KEY || "";
  const workspace = process.env.DASHSCOPE_WORKSPACE || "";
  const region = process.env.QWEN_REALTIME_REGION || "ap-southeast-1";
  const model = process.env.QWEN_REALTIME_MODEL || "qwen3.8-omni-flash-realtime";
  const voice = process.env.QWEN_REALTIME_VOICE || "Cherry";
  // A real workspace id (not the .env.example placeholder).
  const configured = Boolean(key) && Boolean(workspace) && !/x{4,}/i.test(workspace);
  const host = `${workspace}.${region}.maas.aliyuncs.com`;
  const webrtcUrl = `https://${host}/api/v1/webrtc/realtime?model=${encodeURIComponent(model)}`;
  return { key, workspace, region, model, voice, configured, host, webrtcUrl };
}
