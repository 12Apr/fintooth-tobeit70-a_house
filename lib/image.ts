"use client";
/** Resize + re-encode in the browser: smaller upload and strips EXIF (GPS). */
export async function resizeImage(file: File, max = 800, quality = 0.85): Promise<Blob> {
  const bmp = await createImageBitmap(file); const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("resize failed"))), "image/jpeg", quality));
}
