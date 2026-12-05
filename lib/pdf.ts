import { buildPages, PAGE_H, PAGE_W } from "./paper";
import { fileName } from "./doc";
import type { Doc } from "./types";

/** Render each A4 page to an image and assemble a PDF. Runs in the browser only. */
export async function makePdf(d: Doc): Promise<Blob> {
  await document.fonts?.ready;
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  const pages = buildPages(d);
  const off = document.createElement("div");
  off.style.cssText = "position:fixed;left:-12000px;top:0;";
  document.body.append(off);
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  try {
    for (let i = 0; i < pages.length; i++) {
      off.append(pages[i]);
      const cv = await html2canvas(pages[i], { scale: 2.2, backgroundColor: "#ffffff", logging: false, width: PAGE_W, height: PAGE_H, windowWidth: 1200 });
      if (i) pdf.addPage();
      pdf.addImage(cv.toDataURL("image/jpeg", 0.93), "JPEG", 0, 0, 210, 297);
      pages[i].remove();
    }
  } finally {
    off.remove();
  }
  return pdf.output("blob");
}

export function saveBlob(blob: Blob, name: string) {
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}

export async function downloadPdf(d: Doc) {
  saveBlob(await makePdf(d), fileName(d));
}
