"use client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/client";

export type CallState = "idle" | "calling" | "incoming" | "connected";
type Sig = { t: "invite"; video: boolean } | { t: "accept" } | { t: "decline" } | { t: "bye" } | { t: "offer"; sdp: RTCSessionDescriptionInit } | { t: "answer"; sdp: RTCSessionDescriptionInit } | { t: "ice"; c: RTCIceCandidateInit } | { t: "typing" } | { t: "new" };

export function iceServers(): RTCIceServer[] {
  const s: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  const url = process.env.NEXT_PUBLIC_TURN_URL;
  if (url) s.push({ urls: url, username: process.env.NEXT_PUBLIC_TURN_USERNAME, credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL });
  return s;
}

/** 1:1 voice/video call. Signalling = private Supabase Realtime broadcast channel `call:<appointmentId>` (RLS: participants of a booked appointment only). Media is peer-to-peer DTLS-SRTP. */
export class CallClient {
  private ch: RealtimeChannel; private pc: RTCPeerConnection | null = null; private local: MediaStream | null = null;
  private pendingIce: RTCIceCandidateInit[] = []; private isCaller = false; private video = false;
  constructor(private id: string, private cb: { onState: (s: CallState) => void; onLocal: (s: MediaStream | null) => void; onRemote: (s: MediaStream | null) => void; onVideo: (v: boolean) => void; onError: (m: string) => void; onTyping?: () => void; onNew?: () => void }) {
    this.ch = supabaseBrowser().channel(`call:${id}`, { config: { private: true, broadcast: { self: false } } });
    this.ch.on("broadcast", { event: "sig" }, ({ payload }) => this.onSig(payload as Sig)).subscribe();
  }
  private send(p: Sig) { void this.ch.send({ type: "broadcast", event: "sig", payload: p }); }
  private async media(video: boolean) {
    try { this.local = await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { facingMode: "user", width: { ideal: 640 } } : false }); this.cb.onLocal(this.local); return true; }
    catch { this.cb.onError(video ? "เปิดกล้อง/ไมค์ไม่ได้ กรุณาอนุญาตสิทธิ์ในเบราว์เซอร์" : "เปิดไมค์ไม่ได้ กรุณาอนุญาตสิทธิ์ในเบราว์เซอร์"); return false; }
  }
  private setup() {
    const pc = new RTCPeerConnection({ iceServers: iceServers() }); this.pc = pc; const remote = new MediaStream();
    this.local?.getTracks().forEach((tr) => pc.addTrack(tr, this.local!));
    pc.ontrack = (e) => { e.streams[0]?.getTracks().forEach((tr) => remote.addTrack(tr)); this.cb.onRemote(remote); };
    pc.onicecandidate = (e) => { if (e.candidate) this.send({ t: "ice", c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") this.cb.onState("connected");
      if (["failed", "disconnected", "closed"].includes(pc.connectionState)) { this.cleanup(); this.cb.onState("idle"); }
    };
  }
  /** Lightweight chat signals over the same private channel (only participants can join). Content is never trusted from here: "new" just makes the peer re-fetch via the server. */
  notifyTyping() { this.send({ t: "typing" }); }
  notifyNew() { this.send({ t: "new" }); }
  async start(video: boolean) { this.isCaller = true; this.video = video; if (!(await this.media(video))) return; this.cb.onVideo(video); this.cb.onState("calling"); this.send({ t: "invite", video }); }
  async accept() { this.isCaller = false; if (!(await this.media(this.video))) { this.send({ t: "decline" }); this.cb.onState("idle"); return; } this.cb.onVideo(this.video); this.setup(); this.send({ t: "accept" }); }
  decline() { this.send({ t: "decline" }); this.cb.onState("idle"); }
  hangup() { this.send({ t: "bye" }); this.cleanup(); this.cb.onState("idle"); }
  toggleMic(on: boolean) { this.local?.getAudioTracks().forEach((t) => (t.enabled = on)); }
  toggleCam(on: boolean) { this.local?.getVideoTracks().forEach((t) => (t.enabled = on)); }
  private async onSig(m: Sig) {
    switch (m.t) {
      case "invite": this.video = m.video; this.cb.onState("incoming"); break;
      case "accept": if (this.isCaller) { this.setup(); const o = await this.pc!.createOffer(); await this.pc!.setLocalDescription(o); this.send({ t: "offer", sdp: o }); } break;
      case "offer": if (this.pc) { await this.pc.setRemoteDescription(m.sdp); await this.flush(); const a = await this.pc.createAnswer(); await this.pc.setLocalDescription(a); this.send({ t: "answer", sdp: a }); } break;
      case "answer": if (this.pc) { await this.pc.setRemoteDescription(m.sdp); await this.flush(); } break;
      case "ice": if (this.pc?.remoteDescription) await this.pc.addIceCandidate(m.c).catch(() => {}); else this.pendingIce.push(m.c); break;
      case "typing": this.cb.onTyping?.(); break;
      case "new": this.cb.onNew?.(); break;
      case "decline": this.cleanup(); this.cb.onState("idle"); this.cb.onError("อีกฝ่ายไม่รับสาย"); break;
      case "bye": this.cleanup(); this.cb.onState("idle"); break;
    }
  }
  private async flush() { for (const c of this.pendingIce.splice(0)) await this.pc?.addIceCandidate(c).catch(() => {}); }
  private cleanup() { this.local?.getTracks().forEach((t) => t.stop()); this.local = null; this.pc?.close(); this.pc = null; this.pendingIce = []; this.cb.onLocal(null); this.cb.onRemote(null); }
  destroy() { this.cleanup(); void supabaseBrowser().removeChannel(this.ch); }
}