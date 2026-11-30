import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 30;

type Item = { id: string; name: string; address: string; lat: number; lon: number; text: string };
type Raw = { elements: { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[] };

const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.openstreetmap.fr/api/interpreter",
  "https://overpass.nchc.org.tw/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];
const Body = z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), radius: z.number().int().min(500).max(30000) });

const FRESH_MS = 10 * 60_000;
const STALE_MS = 24 * 60 * 60_000;
const cache = new Map<string, { at: number; items: Item[] }>();

async function ask(url: string, q: string, outer: AbortSignal): Promise<Raw> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 14_000);
  const onAbort = () => ctl.abort();
  outer.addEventListener("abort", onAbort);
  try {
    const r = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", "User-Agent": "FinTooth/1.0 (dental clinic finder; hackathon project)" }, signal: ctl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`${new URL(url).host} -> HTTP ${r.status}`);
    const j = (await r.json()) as Raw;
    if (!Array.isArray(j.elements)) throw new Error("bad");
    return j;
  } catch (e) {
    throw new Error(e instanceof Error && e.message.includes("HTTP") ? e.message : `${new URL(url).host} -> ${e instanceof Error ? e.name + ": " + e.message + (e.cause ? " / " + String((e.cause as Error).message ?? e.cause) : "") : "error"}`);
  } finally {
    clearTimeout(t);
    outer.removeEventListener("abort", onAbort);
  }
}

async function fetchRaw(q: string): Promise<Raw> {
  const stop = new AbortController();
  try {
    return await Promise.any(MIRRORS.map((u) => ask(u, q, stop.signal)));
  } finally {
    stop.abort();
  }
}

async function viaNominatim(lat: number, lon: number, radius: number): Promise<Item[]> {
  const dLat = radius / 111_320, dLon = radius / (111_320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent("dentist")}&format=jsonv2&limit=40&bounded=1&accept-language=th&viewbox=${lon - dLon},${lat + dLat},${lon + dLon},${lat - dLat}`;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 10_000);
  try {
    const r = await fetch(url, { headers: { "User-Agent": "FinTooth/1.0 (dental clinic finder; hackathon project)", Accept: "application/json" }, signal: ctl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`nominatim -> HTTP ${r.status}`);
    const j = (await r.json()) as { place_id: number; lat: string; lon: string; name?: string; display_name?: string }[];
    return j.map((x) => ({ id: `n${x.place_id}`, name: x.name || x.display_name?.split(",")[0] || "คลินิกทันตกรรม", address: x.display_name ?? "", lat: Number(x.lat), lon: Number(x.lon), text: x.name || x.display_name || "" }));
  } finally {
    clearTimeout(t);
  }
}

function toItems(j: Raw): Item[] {
  return j.elements.flatMap((e) => {
    const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon, tg = e.tags ?? {};
    if (la == null || lo == null) return [];
    const name = tg["name:th"] || tg.name || tg["name:en"] || "คลินิกทันตกรรม";
    const address = [tg["addr:housenumber"], tg["addr:street"], tg["addr:subdistrict"] || tg["addr:suburb"], tg["addr:district"] || tg["addr:city"], tg["addr:province"] || tg["addr:state"]].filter(Boolean).join(" ") || tg["addr:full"] || "";
    return [{ id: `${e.type}${e.id}`, name, address, lat: la, lon: lo, text: [name, tg["name:en"], tg.description, tg["healthcare:speciality"], tg.speciality].filter(Boolean).join(" ") }];
  });
}

export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const { lat, lon, radius } = p.data;
  const key = `${lat.toFixed(2)}:${lon.toFixed(2)}:${radius}`;
  const hit = cache.get(key);
  const now = Date.now();
  if (hit && now - hit.at < FRESH_MS) return NextResponse.json({ items: hit.items, cached: true });

  const dLat = radius / 111_320, dLon = radius / (111_320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const q = `[out:json][timeout:12][bbox:${lat - dLat},${lon - dLon},${lat + dLat},${lon + dLon}];(nwr["amenity"="dentist"];nwr["healthcare"="dentist"];);out center tags 120;`;
  try {
    let items: Item[];
    try { items = toItems(await fetchRaw(q)); }
    catch (e) { console.error("[clinics] overpass failed, trying nominatim:", e instanceof AggregateError ? e.errors.map((x: Error) => x.message) : e); items = await viaNominatim(lat, lon, radius); }
    cache.set(key, { at: now, items });
    if (cache.size > 200) { const first = cache.keys().next().value; if (first) cache.delete(first); }
    return NextResponse.json({ items });
  } catch (e) {
    console.error("[clinics] all sources failed:", e);
    if (hit && now - hit.at < STALE_MS) return NextResponse.json({ items: hit.items, cached: true, stale: true });
    return NextResponse.json({ error: "upstream_unavailable" }, { status: 502 });
  }
}