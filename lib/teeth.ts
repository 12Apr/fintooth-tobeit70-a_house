export interface ToothInfo { id: number; nameEn: string; nameTh: string }
const EN = ["Central Incisor", "Lateral Incisor", "Canine", "1st Premolar", "2nd Premolar", "1st Molar", "2nd Molar", "3rd Molar (Wisdom)"];
const TH = ["ฟันตัดซี่กลาง", "ฟันตัดซี่ข้าง", "ฟันเขี้ยว", "ฟันกรามน้อยซี่ที่ 1", "ฟันกรามน้อยซี่ที่ 2", "ฟันกรามซี่ที่ 1", "ฟันกรามซี่ที่ 2", "ฟันกรามซี่ที่ 3 (ฟันคุด)"];
const QUAD = ["", "บนขวา", "บนซ้าย", "ล่างซ้าย", "ล่างขวา"];
export const TEETH: ToothInfo[] = [1, 2, 3, 4].flatMap((q) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: q * 10 + n, nameEn: EN[n - 1], nameTh: `${TH[n - 1]} ${QUAD[q]}` })));
export const toothInfo = (id: number) => TEETH.find((t) => t.id === id);
