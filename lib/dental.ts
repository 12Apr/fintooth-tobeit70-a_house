/* Shared constants for the 3D dental diagram */

/* Monochrome palette: one purple hue, varied by lightness only.
   The gum is the single deliberate exception (red). */
export const MONO = {
  50: "#F6F3FC",
  100: "#ECE6F8",
  200: "#D9CEF1",
  300: "#BDA9E4",
  400: "#9C82D3",
  500: "#7C5BBE",
  600: "#5F3E9E",
  700: "#47307A",
  800: "#2F2152",
  900: "#1B1432",
} as const;

export const GUM_COLOR = "#B93A48";
export const RESTORATION_GRAY = "#9A98A6"; // neutral metal tone for fillings / crown collars

export type ToothKind = "incisor" | "canine" | "premolar" | "molar";
export interface ToothType {
  kind: ToothKind;
  w: number; // mesiodistal width (mm, approx.)
  h: number; // crown height
  d: number; // buccolingual depth
}

/* index 0..7 = FDI digit 1..8 (central incisor -> third molar) */
export const TOOTH_TYPES: ToothType[] = [
  { kind: "incisor", w: 8.5, h: 10.5, d: 7 },
  { kind: "incisor", w: 6.5, h: 9.5, d: 6.5 },
  { kind: "canine", w: 7.5, h: 10.5, d: 8 },
  { kind: "premolar", w: 7, h: 8.5, d: 9 },
  { kind: "premolar", w: 7, h: 8, d: 9 },
  { kind: "molar", w: 10.5, h: 7.5, d: 10.5 },
  { kind: "molar", w: 10, h: 7, d: 10 },
  { kind: "molar", w: 9.5, h: 6.5, d: 9.5 },
];

/* Dental sextants: 6 zones used to log symptoms (avoids mis-pointing at the wrong tooth
   when the pain is referred). `pair` is the opposing zone where referred pain may originate. */
export interface Sextant {
  id: number;
  name: string;
  th: string;
  sub: string;
  jaw: "upper" | "lower";
  teeth: number[];
  pair: number;
}

export const SEXTANTS: Sextant[] = [
  { id: 1, name: "Sextant 1", th: "ฟันหลังบนขวา", sub: "กรามใหญ่–กรามน้อย", jaw: "upper", teeth: [18, 17, 16, 15, 14], pair: 6 },
  { id: 2, name: "Sextant 2", th: "ฟันหน้าบน", sub: "ฟันตัด–ฟันเขี้ยว", jaw: "upper", teeth: [13, 12, 11, 21, 22, 23], pair: 5 },
  { id: 3, name: "Sextant 3", th: "ฟันหลังบนซ้าย", sub: "กรามน้อย–กรามใหญ่", jaw: "upper", teeth: [24, 25, 26, 27, 28], pair: 4 },
  { id: 4, name: "Sextant 4", th: "ฟันหลังล่างซ้าย", sub: "กรามใหญ่–กรามน้อย", jaw: "lower", teeth: [38, 37, 36, 35, 34], pair: 3 },
  { id: 5, name: "Sextant 5", th: "ฟันหน้าล่าง", sub: "ฟันตัด–ฟันเขี้ยว", jaw: "lower", teeth: [33, 32, 31, 41, 42, 43], pair: 2 },
  { id: 6, name: "Sextant 6", th: "ฟันหลังล่างขวา", sub: "กรามน้อย–กรามใหญ่", jaw: "lower", teeth: [44, 45, 46, 47, 48], pair: 1 },
];

export const getSextant = (id: number | null): Sextant | undefined =>
  id == null ? undefined : SEXTANTS.find((z) => z.id === id);

export const zoneOf = (fdi: number): number | null =>
  SEXTANTS.find((z) => z.teeth.includes(fdi))?.id ?? null;

export const zoneRange = (z: Sextant): string => `${z.teeth[0]}–${z.teeth[z.teeth.length - 1]}`;

export const isWisdom = (fdi: number): boolean => fdi % 10 === 8;

/* Per-tooth customization ("Customize My Teeth") */
export type Restoration = "none" | "filling" | "crown";

export interface ToothCustom {
  missing: boolean; // extracted / lost -> ghost
  sink: number; // 0..1, how far the tooth is sunk in the gum (impacted / not erupted)
  tilt: boolean; // tilted 45 degrees (impacted wisdom tooth)
  dx: number; // sideways shift (crowding), model units
  dz: number; // forward / backward shift (protrusion)
  rot: number; // rotation around the vertical axis, degrees
  resto: Restoration;
}

export const DEFAULT_CUSTOM: ToothCustom = {
  missing: false,
  sink: 0,
  tilt: false,
  dx: 0,
  dz: 0,
  rot: 0,
  resto: "none",
};

export type CustomMap = Record<number, Partial<ToothCustom>>;

export const withDefaults = (c?: Partial<ToothCustom>): ToothCustom => ({ ...DEFAULT_CUSTOM, ...c });

export const isCustomized = (c?: Partial<ToothCustom>): boolean => {
  if (!c) return false;
  const f = withDefaults(c);
  return (
    f.missing ||
    f.sink > 0 ||
    f.tilt ||
    f.dx !== 0 ||
    f.dz !== 0 ||
    f.rot !== 0 ||
    f.resto !== "none"
  );
};