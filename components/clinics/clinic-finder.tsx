"use client";
import * as React from "react";
import { Loader2, MapPin, Navigation, Share2, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Empty } from "@/components/ui/bits";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type Clinic = { id: string; name: string; address: string; lat: number; lon: number; km: number; phone?: string; text: string };
const TABS = [
  { k: "all", l: "ทั้งหมด", re: null },
  { k: "general", l: "ทำฟัน", re: /ทำฟัน|general|ทั่วไป|dental|dentist|ทันต/i },
  { k: "wisdom", l: "ผ่าฟันคุด", re: /ฟันคุด|wisdom|surg|ศัลย|oral/i },
  { k: "ortho", l: "จัดฟัน", re: /จัดฟัน|ortho|brace|invisalign|เหล็กดัด/i },
  { k: "veneer", l: "วีเนียร์", re: /วีเนียร์|veneer|cosmetic|ความงาม|เสริมสวย/i },
  { k: "implant", l: "รากฟันเทียม", re: /รากฟันเทียม|implant/i },
  { k: "whiten", l: "ฟอกสีฟัน", re: /ฟอกสี|whiten|bleach/i },
  { k: "kids", l: "ทันตกรรมเด็ก", re: /เด็ก|kid|child|pedo/i },
] as const;

const rad = (d: number) => (d * Math.PI) / 180;
const km = (a: number, b: number, c: number, d: number) => { const x = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const fmtKm = (v: number) => (v < 1 ? `${Math.round(v * 1000)} ม.` : `${v.toFixed(1)} กม.`);
const mapsDir = (c: Clinic) => `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}&travelmode=driving`;
const mapsView = (c: Clinic) => `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lon}`;

const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
async function overpass(q: string) {
  let last: unknown;
  for (const url of OVERPASS) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 15_000);
    try { const r = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ctl.signal }); if (r.ok) return r; last = new Error(String(r.status)); }
    catch (e) { last = e; } finally { clearTimeout(timer); }
  }
  throw last ?? new Error("overpass");
}
async function fetchClinics(lat: number, lon: number, radius: number): Promise<Clinic[]> {
  const q = `[out:json][timeout:12];(nwr["amenity"="dentist"](around:${radius},${lat},${lon});nwr["healthcare"="dentist"](around:${radius},${lat},${lon}););out center tags 120;`;
  const r = await overpass(q);
  const j = (await r.json()) as { elements: { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[] };
  const seen = new Set<string>();
  return j.elements.flatMap((e) => {
    const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon, tg = e.tags ?? {}; if (la == null || lo == null) return [];
    const name = tg["name:th"] || tg.name || tg["name:en"] || "คลินิกทันตกรรม"; const key = `${name}|${la.toFixed(4)}|${lo.toFixed(4)}`; if (seen.has(key)) return []; seen.add(key);
    const addr = [tg["addr:housenumber"], tg["addr:street"], tg["addr:subdistrict"] || tg["addr:suburb"], tg["addr:district"] || tg["addr:city"], tg["addr:province"] || tg["addr:state"]].filter(Boolean).join(" ") || tg["addr:full"] || "";
    return [{ id: `${e.type}${e.id}`, name, address: addr, lat: la, lon: lo, km: km(lat, lon, la, lo), phone: tg.phone || tg["contact:phone"], text: [name, tg["name:en"], tg.description, tg["healthcare:speciality"], tg.speciality].filter(Boolean).join(" ") }];
  }).sort((a, b) => a.km - b.km);
}

export function ClinicFinder() {
  const toast = useToast();
  const [state, setState] = React.useState<"idle" | "locating" | "loading" | "ready" | "denied" | "error">("idle");
  const [items, setItems] = React.useState<Clinic[]>([]); const [tab, setTab] = React.useState<(typeof TABS)[number]["k"]>("all"); const [radius, setRadius] = React.useState(5000);
  const posRef = React.useRef<{ lat: number; lon: number } | null>(null);

  const load = React.useCallback(async (rad: number) => {
    const p = posRef.current; if (!p) return; setState("loading");
    try { setItems(await fetchClinics(p.lat, p.lon, rad)); setRadius(rad); setState("ready"); } catch { setState("error"); }
  }, []);
  const locate = React.useCallback(() => {
    if (!navigator.geolocation) return setState("denied"); setState("locating");
    navigator.geolocation.getCurrentPosition((g) => { posRef.current = { lat: g.coords.latitude, lon: g.coords.longitude }; void load(5000); }, () => setState("denied"), { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 });
  }, [load]);
  React.useEffect(() => { locate(); }, [locate]);

  const active = TABS.find((x) => x.k === tab)!;
  const list = active.re ? items.filter((c) => active.re!.test(c.text)) : items;
  const share = async (c: Clinic) => {
    const data = { title: c.name, text: `${c.name}${c.address ? ` — ${c.address}` : ""}`, url: mapsView(c) };
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(`${data.text}\n${data.url}`); toast("คัดลอกลิงก์คลินิกแล้ว"); } } catch { /* cancelled */ }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <div><h1 className="text-2xl font-semibold">คลินิกใกล้ฉัน</h1><p className="text-sm text-ink-soft">ค้นหาจากตำแหน่งปัจจุบันของคุณ เรียงจากใกล้ที่สุด · ข้อมูลจาก OpenStreetMap</p></div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="ประเภทคลินิก">
        {TABS.map((x) => <button key={x.k} role="tab" aria-selected={tab === x.k} onClick={() => setTab(x.k)} className={cn("shrink-0 rounded-full border px-4 py-2 text-sm font-medium", tab === x.k ? "border-primary-600 bg-primary-600 text-white" : "border-line bg-white text-ink-soft")}>{x.l}</button>)}
      </div>
      {(state === "locating" || state === "loading") && <div className="flex items-center justify-center gap-2 py-16 text-ink-soft"><Loader2 className="h-5 w-5 animate-spin" />{state === "locating" ? "กำลังหาตำแหน่งของคุณ…" : "กำลังค้นหาคลินิก…"}</div>}
      {state === "denied" && <Card className="space-y-3 p-6 text-center"><LocateFixed className="mx-auto h-10 w-10 text-primary-500" /><p className="font-semibold">ต้องอนุญาตการเข้าถึงตำแหน่ง</p><p className="text-sm text-ink-soft">เปิดสิทธิ์ตำแหน่งของเบราว์เซอร์สำหรับเว็บนี้ แล้วลองอีกครั้ง</p><Button onClick={locate}>ลองอีกครั้ง</Button></Card>}
      {state === "error" && <Card className="space-y-3 p-6 text-center"><p className="font-semibold">ค้นหาไม่สำเร็จ</p><Button onClick={() => load(radius)}>ลองใหม่</Button></Card>}
      {state === "ready" && (list.length === 0 ? (
        <div className="space-y-3"><Empty icon={<MapPin className="h-8 w-8" />} title="ไม่พบคลินิกในรัศมีนี้" sub={tab !== "all" ? "ข้อมูลประเภทในแผนที่อาจไม่ครบ ลองดู “ทั้งหมด” หรือขยายระยะ" : undefined} />
          {radius < 20000 && <div className="text-center"><Button variant="outline" onClick={() => load(radius * 2)}>ขยายเป็น {(radius * 2) / 1000} กม.</Button></div>}</div>
      ) : (
        <ul className="space-y-3">{list.slice(0, 40).map((c) => (
          <li key={c.id}><Card className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-lg font-semibold">{c.name}</p><p className="mt-0.5 text-sm text-ink-soft">{c.address || "ไม่ระบุที่อยู่ในแผนที่"}</p></div>
              <span className="shrink-0 rounded-full bg-primary-50 px-3 py-1 text-sm font-semibold text-primary-800">{fmtKm(c.km)}</span></div>
            <div className="flex gap-2"><Button variant="outline" className="flex-1" onClick={() => share(c)}><Share2 className="h-4 w-4" />แชร์</Button>
              <a href={mapsDir(c)} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 text-sm font-medium text-white hover:bg-primary-700"><Navigation className="h-4 w-4" />นำทาง</a></div>
          </Card></li>))}</ul>
      ))}
    </div>
  );
}