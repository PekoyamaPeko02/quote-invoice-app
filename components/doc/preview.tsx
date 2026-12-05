"use client";
import { useEffect, useRef, useState } from "react";
import { buildPages, PAGE_H, PAGE_W } from "@/lib/paper";
import type { Doc } from "@/lib/types";

/** Live A4 preview. Pages are built as plain DOM (see lib/paper.ts) and scaled to fit. */
export function Preview({ doc }: { doc: Doc }) {
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [fontsTick, setFontsTick] = useState(0);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    document.fonts?.ready.then(() => setFontsTick((t) => t + 1));
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      const el = host.current;
      if (!el || !width) return;
      const pages = buildPages(doc);
      const sc = Math.min(1, width / PAGE_W);
      const frag = document.createDocumentFragment();
      pages.forEach((p, i) => {
        const pw = document.createElement("div");
        pw.className = "paper-pw";
        pw.style.width = PAGE_W * sc + "px";
        pw.style.height = PAGE_H * sc + "px";
        p.style.transform = `scale(${sc})`;
        pw.append(p);
        frag.append(pw);
        if (pages.length > 1) {
          const n = document.createElement("div");
          n.className = "paper-no";
          n.textContent = `หน้า ${i + 1} / ${pages.length}`;
          frag.append(n);
        }
      });
      el.replaceChildren(frag);
    }, 90);
    return () => clearTimeout(t);
  }, [doc, width, fontsTick]);

  return (
    <div className="print-root">
      <div ref={host} className="paper-pages" aria-label="ตัวอย่างเอกสาร" />
    </div>
  );
}
