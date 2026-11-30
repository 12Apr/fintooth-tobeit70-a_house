"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Camera, CheckCircle2, ImagePlus, Loader2, Mic, MicOff, Paperclip, Phone, PhoneOff, ScanFace, Send, ShieldCheck, Video, VideoOff, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { Stars } from "@/components/ui/bits";
import { PassportBubble } from "@/components/consult/passport-bubble";
import { attachDiagram, attachMedia, endConsult, ensurePassportShared, listMessages, sendText, submitReview, type ChatMsg } from "@/actions/room";
import { supabaseBrowser } from "@/lib/supabase/client";
import { resizeImage } from "@/lib/image";
import { CallClient, type CallState } from "@/lib/webrtc";
import { cn, fmtTime } from "@/lib/utils";

function Media({ path, kind }: { path: string; kind: "image" | "video" }) {
  const [url, setUrl] = React.useState<string | null>(null);
  React.useEffect(() => { supabaseBrowser().storage.from("consult-media").createSignedUrl(path, 3600).then(({ data }: { data: { signedUrl: string } | null }) => setUrl(data?.signedUrl ?? null)); }, [path]);
  if (!url) return <div className="grid h-40 w-56 place-items-center rounded-xl bg-primary-50"><Loader2 className="h-5 w-5 animate-spin text-primary-500" /></div>;
  // eslint-disable-next-line @next/next/no-img-element
  return kind === "image" ? <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="รูปที่แนบ" className="max-h-72 rounded-xl" /></a> : <video src={url} controls playsInline className="max-h-72 rounded-xl" />;
}
function DiagramBubble({ m }: { m: Record<string, unknown> }) {
  const arr = (k: string) => (Array.isArray(m[k]) ? (m[k] as unknown[]).map(String) : []);
  return (
    <div className="w-64 space-y-1.5 text-sm"><p className="flex items-center gap-1.5 font-semibold"><ScanFace className="h-4 w-4" />Diagram ฟัน</p>
      {typeof m.zoneLabel === "string" && <p>โซน: {m.zoneLabel}{m.tooth ? ` (ซี่ ${String(m.tooth)})` : ""}</p>}
      {arr("symptoms").length > 0 && <p>อาการ: {arr("symptoms").join(", ")}</p>}{m.pain != null && <p>ระดับปวด: {String(m.pain)}/10</p>}{typeof m.note === "string" && m.note && <p>หมายเหตุ: {m.note}</p>}
      {arr("missing").length > 0 && <p>ฟันที่หายไป: {arr("missing").join(", ")}</p>}{arr("impacted").length > 0 && <p>ฟันคุด/ยังไม่ขึ้น: {arr("impacted").join(", ")}</p>}{arr("resto").length > 0 && <p>เคยอุด/ครอบ: {arr("resto").join(", ")}</p>}</div>
  );
}
function ReviewBox({ id, onDone }: { id: string; onDone: () => void }) {
  const toast = useToast(); const [r, setR] = React.useState(0); const [c, setC] = React.useState(""); const [p, start] = React.useTransition();
  return (
    <div className="mx-auto w-full max-w-md space-y-3 rounded-2xl border border-primary-200 bg-primary-50 p-4">
      <p className="font-semibold">รีวิวทันตแพทย์</p>
      <div className="flex gap-1" role="radiogroup" aria-label="ให้ดาว">{[1, 2, 3, 4, 5].map((i) => <button key={i} role="radio" aria-checked={r === i} aria-label={`${i} ดาว`} onClick={() => setR(i)} className="p-1"><Star className={cn("h-8 w-8", i <= r ? "fill-amber-400 text-amber-400" : "text-primary-200")} /></button>)}</div>
      <Textarea value={c} onChange={(e) => setC(e.target.value)} maxLength={1000} placeholder="เล่าประสบการณ์การปรึกษา (ไม่บังคับ)" />
      <Button disabled={!r || p} className="w-full" onClick={() => start(async () => { const x = await submitReview(id, r, c); if (x.ok) { toast("ขอบคุณสำหรับรีวิว"); onDone(); } else toast(x.error, "error"); })}>ส่งรีวิว</Button>
    </div>
  );
}

export function Room({ appointmentId, meId, role, otherName, startsAt, endsAt, initialState, status, reviewed, initial }: {
  appointmentId: string; meId: string; role: "patient" | "doctor"; otherName: string; startsAt: string; endsAt: string; initialState: "early" | "open" | "ended" | "cancelled"; status: string; reviewed: boolean; initial: ChatMsg[];
}) {
  const router = useRouter(); const toast = useToast();
  const [msgs, setMsgs] = React.useState<ChatMsg[]>(initial); const [text, setText] = React.useState(""); const [sending, setSending] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now()); const [done, setDone] = React.useState(status === "completed" || initialState === "ended"); const [didReview, setDidReview] = React.useState(reviewed);
  const [call, setCall] = React.useState<CallState>("idle"); const [withVideo, setWithVideo] = React.useState(false); const [mic, setMic] = React.useState(true); const [cam, setCam] = React.useState(true);
  const [peerTyping, setPeerTyping] = React.useState(false); const typingTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null); const lastTypingSent = React.useRef(0);
  const [ending, setEnding] = React.useState(false); const [uploading, setUploading] = React.useState(false);
  const clientRef = React.useRef<CallClient | null>(null); const localRef = React.useRef<HTMLVideoElement>(null); const remoteRef = React.useRef<HTMLVideoElement>(null); const listRef = React.useRef<HTMLDivElement>(null); const contentRef = React.useRef<HTMLDivElement>(null); const stick = React.useRef(true);
  const [localStream, setLocal] = React.useState<MediaStream | null>(null); const [remoteStream, setRemote] = React.useState<MediaStream | null>(null);

  const open = !done && now >= new Date(startsAt).getTime() - 15 * 60_000 && now <= new Date(endsAt).getTime() + 30 * 60_000;
  React.useEffect(() => { const i = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(i); }, []);
  const add = React.useCallback((m: ChatMsg) => setMsgs((s) => (s.some((x) => x.id === m.id) ? s : [...s, m])), []);

  // realtime messages (RLS: participants only) + slow poll as safety net
  React.useEffect(() => {
    if (initialState === "early" && !open) return;
    const sb = supabaseBrowser();
    const ch = sb.channel(`msgs:${appointmentId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `appointment_id=eq.${appointmentId}` }, (p: { new: Record<string, unknown> }) => {
      const n = p.new as { id: string; sender_id: string; kind: string; body: string | null; media_path: string | null; meta: Record<string, unknown>; created_at: string };
      add({ id: n.id, senderId: n.sender_id, kind: n.kind, body: n.body, mediaPath: n.media_path, meta: n.meta ?? {}, createdAt: n.created_at });
      if (n.kind === "system") setDone(true);
    }).subscribe();
    const poll = setInterval(async () => { const r = await listMessages(appointmentId); if (r.ok) { setMsgs(r.items); if (r.items.some((m) => m.kind === "system")) setDone(true); } }, 6_000);
    return () => { void sb.removeChannel(ch); clearInterval(poll); };
  }, [appointmentId, add, initialState, open]);

  React.useEffect(() => { if (role === "patient" && open && !done) void ensurePassportShared(appointmentId); }, [role, open, done, appointmentId]);
  // scroll only inside the message list; follow new content while the user is near the bottom
  const toBottom = React.useCallback(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; }, []);
  React.useEffect(() => { const last = msgs[msgs.length - 1]; if (stick.current || last?.senderId === meId) { stick.current = true; toBottom(); } }, [msgs, peerTyping, done, didReview, meId, toBottom]);
  React.useEffect(() => {
    const c = contentRef.current; if (!c || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { if (stick.current) toBottom(); }); ro.observe(c); return () => ro.disconnect();
  }, [toBottom, initialState, open]);
  React.useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);

  React.useEffect(() => {
    if (!open || done) return;
    const c = new CallClient(appointmentId, { onState: setCall, onLocal: setLocal, onRemote: setRemote, onVideo: setWithVideo, onError: (m) => toast(m, "error"),
      onTyping: () => { setPeerTyping(true); if (typingTimer.current) clearTimeout(typingTimer.current); typingTimer.current = setTimeout(() => setPeerTyping(false), 3500); },
      onNew: async () => { setPeerTyping(false); const r = await listMessages(appointmentId); if (r.ok) { setMsgs(r.items); if (r.items.some((m) => m.kind === "system")) setDone(true); } } });
    clientRef.current = c; return () => { c.destroy(); clientRef.current = null; if (typingTimer.current) clearTimeout(typingTimer.current); };
  }, [appointmentId, open, done, toast]);
  React.useEffect(() => { if (localRef.current) localRef.current.srcObject = localStream; }, [localStream, call]);
  React.useEffect(() => { if (remoteRef.current) remoteRef.current.srcObject = remoteStream; }, [remoteStream, call]);

  const send = async () => { const b = text.trim(); if (!b || sending) return; setSending(true); const r = await sendText(appointmentId, b); setSending(false); if (!r.ok) return toast(r.error, "error"); setText(""); clientRef.current?.notifyNew(); };
  const onType = (v: string) => { setText(v); const n = Date.now(); if (v && n - lastTypingSent.current > 1500) { lastTypingSent.current = n; clientRef.current?.notifyTyping(); } };
  const upload = async (file?: File) => {
    if (!file) return; const isVideo = file.type.startsWith("video/"); const isImage = file.type.startsWith("image/");
    if (!isVideo && !isImage) return toast("รองรับเฉพาะรูปภาพและวิดีโอ", "error"); if (isVideo && file.size > 50 * 1024 * 1024) return toast("วิดีโอต้องไม่เกิน 50MB", "error");
    setUploading(true);
    try {
      const body: Blob = isImage ? await resizeImage(file, 1600) : file; const ext = isImage ? "jpg" : file.type.includes("webm") ? "webm" : file.type.includes("quicktime") ? "mov" : "mp4";
      const path = `${appointmentId}/${meId}/${Date.now()}.${ext}`;
      const up = await supabaseBrowser().storage.from("consult-media").upload(path, body, { contentType: isImage ? "image/jpeg" : file.type }); if (up.error) throw up.error;
      const r = await attachMedia(appointmentId, isImage ? "image" : "video", path); if (!r.ok) throw new Error(r.error);
    } catch { toast("ส่งไฟล์ไม่สำเร็จ", "error"); } finally { setUploading(false); }
  };

  if (initialState === "early" && !open) return (
    <div className="mx-auto max-w-md space-y-3 px-4 py-16 text-center"><ShieldCheck className="mx-auto h-12 w-12 text-primary-500" /><h2 className="text-xl font-semibold">ยังไม่ถึงเวลานัด</h2>
      <p className="text-sm text-ink-soft">ห้องจะเปิด 15 นาทีก่อนเวลานัด กับ {otherName} ระบบจะเตือนคุณอัตโนมัติ</p><Button variant="outline" onClick={() => router.refresh()}>รีเฟรช</Button></div>
  );
  const inCall = call === "calling" || call === "connected";

  return (
    <div className="fixed inset-0 z-50 bg-white"><div className="mx-auto flex h-dvh max-w-3xl flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-line bg-white px-3 py-2.5">
        <Link href={role === "doctor" ? "/doctor" : "/consult/appointments"} aria-label="กลับ" className="grid h-9 w-9 place-items-center rounded-full hover:bg-primary-50"><ArrowLeft className="h-5 w-5" /></Link>
        <p className="truncate font-semibold">{otherName || "ห้องปรึกษา"}</p>
      </div>
      {(inCall || call === "incoming") && (
        <div className="relative shrink-0 bg-ink">
          {call === "incoming" ? (
            <div className="flex items-center justify-between gap-3 p-4 text-white"><p className="font-medium">{otherName || "อีกฝ่าย"} กำลังโทรหา ({withVideo ? "วิดีโอ" : "เสียง"})</p>
              <div className="flex gap-2"><Button variant="danger" size="sm" onClick={() => clientRef.current?.decline()}><PhoneOff className="h-4 w-4" />ปฏิเสธ</Button><Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => clientRef.current?.accept()}><Phone className="h-4 w-4" />รับสาย</Button></div></div>
          ) : (<>
            <div className="grid h-56 place-items-center sm:h-72">
              {withVideo ? <video ref={remoteRef} autoPlay playsInline className="h-full w-full object-cover" /> : <><audio ref={remoteRef as unknown as React.RefObject<HTMLAudioElement>} autoPlay /><div className="text-center text-white"><div className="mx-auto mb-2 grid h-20 w-20 place-items-center rounded-full bg-primary-600"><Phone className="h-9 w-9" /></div><p>{call === "calling" ? "กำลังโทร…" : "สายเสียง"} · {otherName}</p></div></>}
              {withVideo && call === "calling" && <p className="absolute text-white">กำลังโทร…</p>}
            </div>
            {withVideo && <video ref={localRef} autoPlay playsInline muted className="absolute bottom-16 right-3 h-24 w-20 rounded-xl border-2 border-white object-cover shadow-lg sm:h-32 sm:w-24" />}
            <div className="flex items-center justify-center gap-3 p-3">
              <Button size="icon" variant="light" aria-label="ไมค์" onClick={() => { setMic(!mic); clientRef.current?.toggleMic(!mic); }}>{mic ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}</Button>
              {withVideo && <Button size="icon" variant="light" aria-label="กล้อง" onClick={() => { setCam(!cam); clientRef.current?.toggleCam(!cam); }}>{cam ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}</Button>}
              <Button size="icon" variant="danger" aria-label="วางสาย" onClick={() => clientRef.current?.hangup()}><PhoneOff className="h-5 w-5" /></Button></div>
          </>)}
        </div>
      )}

      <div ref={listRef} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-primary-50/40" aria-live="polite">
      <div ref={contentRef} className="space-y-3 px-4 py-4">
        {role === "patient" && <p className="mx-auto flex w-fit items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs text-ink-soft shadow-soft"><ShieldCheck className="h-3.5 w-3.5 text-primary-600" />ระบบส่ง Passport ให้หมอแล้ว (ไม่รวมวันเกิด เบอร์โทร ผู้ติดต่อฉุกเฉิน และข้อมูลประกัน)</p>}
        {msgs.map((m) => {
          if (m.kind === "system") return <p key={m.id} className="text-center text-xs text-ink-soft">{m.body}</p>;
          const mine = m.senderId === meId;
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-soft", mine ? "rounded-br-md bg-primary-600 text-white" : "rounded-bl-md bg-white")}>
                {m.kind === "text" && <p className="whitespace-pre-wrap break-words text-[15px]">{m.body}</p>}
                {m.kind === "image" && m.mediaPath && <Media path={m.mediaPath} kind="image" />}{m.kind === "video" && m.mediaPath && <Media path={m.mediaPath} kind="video" />}
                {m.kind === "diagram" && <div className={mine ? "text-white" : ""}><DiagramBubble m={m.meta} /></div>}{m.kind === "passport" && <PassportBubble meta={m.meta} mine={mine} viewer={role} />}
                <p className={cn("mt-1 text-right text-[10px]", mine ? "text-primary-100" : "text-ink-soft")}>{fmtTime(m.createdAt)}</p>
              </div>
            </div>
          );
        })}
        {peerTyping && !done && (
          <div className="flex justify-start" aria-live="polite"><div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-white px-3.5 py-3 shadow-soft"><span className="sr-only">{otherName} กำลังพิมพ์</span>
            {[0, 150, 300].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-primary-400" style={{ animationDelay: `${d}ms` }} />)}<span className="ml-1 text-xs text-ink-soft">{otherName || "อีกฝ่าย"} กำลังพิมพ์…</span></div></div>
        )}
        {done && role === "patient" && !didReview && <ReviewBox id={appointmentId} onDone={() => setDidReview(true)} />}
        {done && didReview && <p className="flex items-center justify-center gap-1.5 text-sm text-ok"><CheckCircle2 className="h-4 w-4" />ขอบคุณสำหรับรีวิว <Stars value={5} size={12} /></p>}
      </div>
      </div>

      {open && !done ? (
        <div className="shrink-0 border-t border-line bg-white p-3">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="soft" disabled={call !== "idle"} onClick={() => clientRef.current?.start(false)}><Phone className="h-4 w-4" />โทรเสียง</Button>
            <Button size="sm" variant="soft" disabled={call !== "idle"} onClick={() => clientRef.current?.start(true)}><Video className="h-4 w-4" />วิดีโอคอล</Button>
            {role === "patient" && <Button size="sm" variant="outline" onClick={async () => { const r = await attachDiagram(appointmentId); toast(r.ok ? "แนบ Diagram แล้ว" : r.error, r.ok ? "ok" : "error"); if (r.ok) clientRef.current?.notifyNew(); }}><ScanFace className="h-4 w-4" />แนบ Diagram</Button>}
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 text-sm font-medium hover:bg-primary-50">{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}รูป/วิดีโอ
              <input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" className="sr-only" disabled={uploading} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
            <Button size="sm" variant="ghost" className="ml-auto text-danger" disabled={ending} onClick={async () => { if (!confirm("จบการปรึกษานี้?")) return; setEnding(true); clientRef.current?.hangup(); const r = await endConsult(appointmentId); setEnding(false); if (r.ok) setDone(true); else toast(r.error, "error"); }}>จบการปรึกษา</Button>
          </div>
          <div className="flex items-end gap-2"><Paperclip className="mb-3 hidden h-5 w-5 text-ink-soft" /><Textarea value={text} onChange={(e) => onType(e.target.value)} rows={1} maxLength={4000} placeholder="พิมพ์ข้อความ…" className="max-h-32 min-h-11 flex-1"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} /><Button size="icon" aria-label="ส่ง" disabled={!text.trim() || sending} onClick={send}>{sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}</Button></div>
        </div>
      ) : <p className="shrink-0 border-t border-line bg-white p-3 text-center text-sm text-ink-soft"><Camera className="mr-1 inline h-4 w-4" />การปรึกษานี้สิ้นสุดแล้ว</p>}
    </div></div>
  );
}