"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  CustomMap,
  GUM_COLOR,
  MONO,
  RESTORATION_GRAY,
  TOOTH_TYPES,
  ToothType,
  getSextant,
  withDefaults,
  zoneOf,
} from "@/lib/dental";

export type ViewMode = "all" | "upper" | "lower";

export interface ToothSceneProps {
  view: ViewMode;
  viewNonce: number;
  showLabels: boolean;
  customs: CustomMap;
  statusOf: (fdi: number) => { treated: boolean; recommended: boolean };
  focus: number | null;
  zone: number | null;
  highlightZones: boolean;
  onPick: (fdi: number | null) => void;
  onHover: (h: { fdi: number; x: number; y: number } | null) => void;
  children?: React.ReactNode;
}

/* ---------- geometry ---------- */
const A = 34; // half arch width
const B = 46; // arch depth
const ZS = 23; // centre the arch on the origin
const HC = 9; // crown height reference
const GAP = 6; // visual gap between the two jaws
const GUM_R = 5.5;
const GUM_SY = 1.4;
const GUM_Y = -6.5;
const SINK_MAX = 7; // mm a tooth can sink into the gum

const PRESETS: Record<ViewMode, { p: [number, number, number]; t: [number, number, number] }> = {
  all: { p: [0, 55, 185], t: [0, 0, -6] },
  upper: { p: [0, -115, 125], t: [0, HC + 2, -6] },
  lower: { p: [0, 115, 125], t: [0, -HC - 2, -6] },
};

function crownGeometry(t: ToothType): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 28, 20);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let x = Math.sign(v.x) * Math.pow(Math.abs(v.x), 0.75);
    let y = v.y;
    let z = Math.sign(v.z) * Math.pow(Math.abs(v.z), 0.75);
    const up = Math.max(y, 0);
    if (t.kind === "incisor") {
      y = Math.min(y, 0.6);
      z *= 1 - 0.55 * up;
    } else if (t.kind === "canine") {
      const s = 1 - 0.5 * up;
      x *= s;
      z *= s;
      y = y > 0 ? y * 1.2 : y;
    } else if (t.kind === "premolar") {
      y += 0.16 * Math.abs(Math.sin(z * 3.4)) * up;
    } else {
      y += 0.3 * Math.abs(Math.sin(x * 3.2) * Math.sin(z * 3.2)) * up;
    }
    p.setXYZ(i, (x * t.w) / 2, ((y + 1) * t.h) / 2, (z * t.d) / 2);
  }
  g.computeVertexNormals();
  return g;
}

const ARC: Array<[number, number]> = [[0, 0]];
{
  let acc = 0;
  let px = 0;
  let pz = B;
  for (let i = 1; i <= 400; i++) {
    const f = (i / 400) * 1.75;
    const x = A * Math.sin(f);
    const z = B * Math.cos(f);
    acc += Math.hypot(x - px, z - pz);
    px = x;
    pz = z;
    ARC.push([f, acc]);
  }
}
function phiAt(dist: number): number {
  for (let i = 1; i < ARC.length; i++) {
    if (ARC[i][1] >= dist) {
      const a = ARC[i - 1];
      const b = ARC[i];
      return a[0] + ((b[0] - a[0]) * (dist - a[1])) / (b[1] - a[1] || 1);
    }
  }
  return 1.75;
}
const CENTERS: number[] = [];
{
  let acc = 0;
  TOOTH_TYPES.forEach((t) => {
    CENTERS.push(acc + t.w / 2);
    acc += t.w + 0.4;
  });
}

function makeLabel(text: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.font = "600 38px 'Kanit', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.strokeText(text, 64, 34);
    ctx.fillStyle = MONO[900];
    ctx.fillText(text, 64, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(9, 4.5, 1);
  sp.renderOrder = 10;
  return sp;
}

function setOpacity(mat: THREE.Material, o: number) {
  const t = o < 1;
  if (mat.transparent !== t) {
    mat.transparent = t;
    mat.needsUpdate = true;
  }
  mat.opacity = o;
}

interface ToothObj {
  fdi: number;
  inner: THREE.Group;
  mat: THREE.MeshStandardMaterial;
  label: THREE.Sprite;
  fill: THREE.Mesh;
  ring: THREE.Mesh;
  tiltSign: number;
}

interface SceneApi {
  teeth: ToothObj[];
  go: (v: ViewMode) => void;
}

export const ToothScene: React.FC<ToothSceneProps> = (props) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<SceneApi | null>(null);
  const P = useRef(props);
  P.current = props;
  const hovRef = useRef<number | null>(null);
  const [failed, setFailed] = useState(false);

  /* ---------- build the scene once ---------- */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const el = renderer.domElement;
    el.style.display = "block";
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", "แผนผังฟัน 3 มิติ แตะที่ซี่ฟันเพื่อเลือก");
    host.appendChild(el);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 1, 1000);
    const controls = new OrbitControls(camera, el);
    controls.enableDamping = true;
    controls.minDistance = 70;
    controls.maxDistance = 320;
    controls.enablePan = false;
    // On touch screens leave vertical swipes to the page so it can still scroll;
    // up/down viewing angles are available through the view buttons instead.
    if (window.matchMedia("(pointer: coarse)").matches) el.style.touchAction = "pan-y";

    scene.add(new THREE.HemisphereLight(0xffffff, MONO[300], 0.95));
    const key = new THREE.DirectionalLight(0xffffff, 0.8);
    key.position.set(60, 120, 110);
    scene.add(key);
    const rim = new THREE.DirectionalLight(MONO[200], 0.35);
    rim.position.set(-90, 30, -70);
    scene.add(rim);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(o: T): T => {
      disposables.push(o);
      return o;
    };

    const crowns = TOOTH_TYPES.map((t) => track(crownGeometry(t)));
    const gumMat = track(new THREE.MeshStandardMaterial({ color: GUM_COLOR, roughness: 0.5 }));
    const restoMat = track(
      new THREE.MeshStandardMaterial({ color: RESTORATION_GRAY, roughness: 0.3, metalness: 0.35 })
    );
    const fillGeo = track(new THREE.SphereGeometry(1, 14, 10));
    const ringGeo = track(new THREE.TorusGeometry(1, 0.11, 8, 36));
    ringGeo.rotateX(Math.PI / 2);
    const teeth: ToothObj[] = [];

    const makeJaw = (isUpper: boolean): THREE.Group => {
      const jaw = new THREE.Group();
      for (const s of [-1, 1]) {
        TOOTH_TYPES.forEach((tt, i) => {
          const f = s * phiAt(CENTERS[i]);
          const x = A * Math.sin(f);
          const z = B * Math.cos(f);
          const patientRight = isUpper ? s > 0 : s < 0;
          const quadrant = isUpper ? (patientRight ? 1 : 2) : patientRight ? 4 : 3;
          const fdi = quadrant * 10 + i + 1;

          const outer = new THREE.Group();
          outer.position.set(x, 0, z - ZS);
          outer.rotation.y = Math.atan2(x / (A * A), z / (B * B));
          const inner = new THREE.Group();
          const mat = track(new THREE.MeshStandardMaterial({ color: MONO[50], roughness: 0.35 }));
          const mesh = new THREE.Mesh(crowns[i], mat);
          mesh.userData.fdi = fdi;
          inner.add(mesh);

          const topY = tt.kind === "incisor" ? tt.h * 0.8 : tt.h * 1.02;
          const fill = new THREE.Mesh(fillGeo, restoMat);
          fill.scale.set(tt.w * 0.2, tt.h * 0.05, tt.d * 0.2);
          fill.position.set(0, topY, 0);
          fill.visible = false;
          inner.add(fill);

          const ring = new THREE.Mesh(ringGeo, restoMat);
          ring.scale.set((tt.w / 2) * 1.0, tt.h * 0.32, (tt.d / 2) * 1.0);
          ring.position.set(0, tt.h * 0.5, 0);
          ring.visible = false;
          inner.add(ring);

          const label = makeLabel(String(fdi));
          track(label.material);
          track(label.material.map as THREE.Texture);
          label.position.set(0, tt.h * 0.55, tt.d / 2 + 6);
          outer.add(label);

          outer.add(inner);
          jaw.add(outer);
          teeth.push({ fdi, inner, mat, label, fill, ring, tiltSign: x > 0 ? 1 : -1 });
        });
      }
      const pts: THREE.Vector3[] = [];
      for (let k = -20; k <= 20; k++) {
        const f = (k / 20) * 1.75;
        pts.push(new THREE.Vector3(A * Math.sin(f), 0, B * Math.cos(f) - ZS));
      }
      const gum = new THREE.Group();
      const tube = track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 100, GUM_R, 18));
      const capGeo = track(new THREE.SphereGeometry(GUM_R, 18, 14));
      gum.add(new THREE.Mesh(tube, gumMat));
      [pts[0], pts[pts.length - 1]].forEach((pt) => {
        const cap = new THREE.Mesh(capGeo, gumMat);
        cap.position.copy(pt);
        gum.add(cap);
      });
      gum.children.forEach((c) => (c.userData.gum = true));
      gum.scale.y = GUM_SY;
      gum.position.y = GUM_Y;
      jaw.add(gum);
      return jaw;
    };

    const upper = makeJaw(true);
    upper.rotation.z = Math.PI;
    upper.position.y = HC + GAP / 2;
    upper.scale.set(1.05, 1, 1.05);
    const lower = makeJaw(false);
    lower.position.y = -HC - GAP / 2;
    scene.add(upper, lower);

    /* camera tween between presets */
    let anim: {
      t: number;
      fp: THREE.Vector3;
      tp: THREE.Vector3;
      ft: THREE.Vector3;
      tt: THREE.Vector3;
    } | null = null;
    const go = (v: ViewMode) => {
      upper.visible = v !== "lower";
      lower.visible = v !== "upper";
      const pr = PRESETS[v];
      anim = {
        t: 0,
        fp: camera.position.clone(),
        tp: new THREE.Vector3(...pr.p),
        ft: controls.target.clone(),
        tt: new THREE.Vector3(...pr.t),
      };
    };

    /* keep the whole arch in frame on narrow (portrait) screens */
    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const base = Math.tan((38 / 2) * (Math.PI / 180));
      camera.fov = camera.aspect < 1 ? Math.min(72, (2 * Math.atan(base / camera.aspect) * 180) / Math.PI) : 38;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const p0 = PRESETS[P.current.view];
    camera.position.set(...p0.p);
    controls.target.set(...p0.t);
    controls.update();
    upper.visible = P.current.view !== "lower";
    lower.visible = P.current.view !== "upper";

    apiRef.current = { teeth, go };

    /* picking */
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hit = (e: PointerEvent): number | null => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const list: THREE.Object3D[] = [];
      [upper, lower].forEach((j) => {
        if (!j.visible) return;
        j.traverse((o) => {
          if (o instanceof THREE.Mesh && (o.userData.fdi || o.userData.gum)) list.push(o);
        });
      });
      const h = ray.intersectObjects(list, false)[0];
      return h && h.object.userData.fdi ? (h.object.userData.fdi as number) : null;
    };

    let down: [number, number] | null = null;
    const onDown = (e: PointerEvent) => {
      down = [e.clientX, e.clientY];
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.buttons !== 0) return;
      const id = hit(e);
      el.style.cursor = id ? "pointer" : "grab";
      if (id !== hovRef.current) {
        hovRef.current = id;
        const r = host.getBoundingClientRect();
        P.current.onHover(id ? { fdi: id, x: e.clientX - r.left, y: e.clientY - r.top } : null);
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      P.current.onPick(hit(e));
    };
    const onLeave = () => {
      hovRef.current = null;
      P.current.onHover(null);
    };
    el.style.cursor = "grab";
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointerleave", onLeave);

    /* render loop: only motion lives here, colours are applied in an effect */
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (anim) {
        anim.t = Math.min(1, anim.t + 0.05);
        const e = 1 - Math.pow(1 - anim.t, 3);
        camera.position.lerpVectors(anim.fp, anim.tp, e);
        controls.target.lerpVectors(anim.ft, anim.tt, e);
        if (anim.t >= 1) anim = null;
      }
      const { customs, focus } = P.current;
      for (const t of teeth) {
        const c = withDefaults(customs[t.fdi]);
        const isFocus = focus === t.fdi;
        const isHover = hovRef.current === t.fdi;
        const lift = c.missing ? 0 : isFocus ? 3 : isHover ? 1.5 : 0;
        const ty = -c.sink * SINK_MAX + lift;
        const ts = c.missing ? 1 : isFocus ? 1.07 : isHover ? 1.03 : 1;
        const g = t.inner;
        g.position.x += (c.dx - g.position.x) * 0.2;
        g.position.y += (ty - g.position.y) * 0.2;
        g.position.z += (c.dz - g.position.z) * 0.2;
        g.rotation.y += ((c.rot * Math.PI) / 180 - g.rotation.y) * 0.2;
        g.rotation.z += ((c.tilt ? t.tiltSign * 0.785 : 0) - g.rotation.z) * 0.2;
        g.scale.setScalar(g.scale.x + (ts - g.scale.x) * 0.2);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointerleave", onLeave);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (el.parentNode === host) host.removeChild(el);
      apiRef.current = null;
    };
  }, []);

  /* ---------- appearance (colour, opacity, markers, labels) ---------- */
  const { customs, statusOf, focus, zone, highlightZones, showLabels } = props;
  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    const zdef = highlightZones ? getSextant(zone) : undefined;
    for (const t of api.teeth) {
      const c = withDefaults(customs[t.fdi]);
      const st = statusOf(t.fdi);
      const isFocus = focus === t.fdi;

      let color: string = MONO[50];
      if (st.treated) color = MONO[400];
      if (st.recommended) color = MONO[800];
      if (isFocus) color = MONO[600];

      let opacity = 1;
      let emissive: string = "#000000";
      let ei = 0;
      let dimmed = false;

      if (zdef) {
        const z = zoneOf(t.fdi);
        if (z === zdef.id) {
          emissive = MONO[500];
          ei = 0.35;
        } else if (z === zdef.pair) {
          emissive = MONO[400];
          ei = 0.14;
        } else {
          opacity = 0.35;
          dimmed = true;
        }
      }
      if (isFocus) {
        emissive = MONO[500];
        ei = 0.55;
      }
      if (c.missing) {
        color = MONO[300];
        opacity = 0.16;
        emissive = "#000000";
        ei = 0;
      }

      t.mat.color.set(color);
      t.mat.emissive.set(emissive);
      t.mat.emissiveIntensity = ei;
      setOpacity(t.mat, opacity);
      t.fill.visible = !c.missing && c.resto === "filling";
      t.ring.visible = !c.missing && c.resto === "crown";
      t.label.visible = showLabels;
      t.label.material.opacity = c.missing ? 0.4 : dimmed ? 0.45 : 1;
    }
  }, [customs, statusOf, focus, zone, highlightZones, showLabels]);

  /* ---------- camera view ---------- */
  const { view, viewNonce } = props;
  useEffect(() => {
    apiRef.current?.go(view);
  }, [view, viewNonce]);

  return (
    <div className="absolute inset-0">
      <div ref={hostRef} className="absolute inset-0" />
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center text-xs text-mono-700 text-center px-6">
          เบราว์เซอร์นี้ไม่รองรับ WebGL จึงแสดงแผนผัง 3 มิติไม่ได้
        </p>
      )}
      {props.children}
    </div>
  );
};