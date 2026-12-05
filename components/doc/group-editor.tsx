"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, Plus, Star, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { fmt, groupSum, lineNet } from "@/lib/doc";
import type { Group, Line } from "@/lib/types";
import { cn } from "@/lib/utils";

const netTxt = (q: string, p: string) => {
  const n = lineNet(q, p);
  return n == null ? "–" : fmt(n);
};
const shortL = (l: string) => {
  const t = l.split(":")[0].trim();
  return t.length > 22 ? t.slice(0, 21) + "…" : t;
};

interface Props {
  g: Group;
  index?: number;
  count?: number;
  collapsed?: boolean;
  showToggle?: boolean;
  quickLabels?: string[];
  onChange: (g: Group) => void;
  onToggleCollapse?: () => void;
  onMove?: (dir: -1 | 1) => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onSaveToLibrary?: () => void;
  onTitleCommit?: (title: string) => void;
  autoFocusTitle?: boolean;
}

/** One item on a document: title, on/off, price, bullet details and extra priced lines. */
export function GroupEditor({ g, index, count = 1, collapsed, showToggle = true, quickLabels = [], onChange, onToggleCollapse, onMove, onDuplicate, onDelete, onSaveToLibrary, onTitleCommit, autoFocusTitle }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<string | null>(autoFocusTitle ? "[data-title]" : null);

  useEffect(() => {
    if (!focus || !box.current) return;
    const el = box.current.querySelector<HTMLInputElement>(focus);
    if (el) {
      el.focus();
      el.scrollIntoView({ block: "nearest" });
    }
    setFocus(null);
  }, [focus, g]);

  const set = (patch: Partial<Group>) => onChange({ ...g, ...patch });
  const setBullet = (j: number, v: string) => set({ bullets: g.bullets.map((b, i) => (i === j ? v : b)) });
  const insertBullet = (at: number, vals: string[] = [""]) => {
    const a = [...g.bullets];
    a.splice(at, 0, ...vals);
    set({ bullets: a });
    setFocus(`[data-bi="${at + vals.length - 1}"]`);
  };
  const removeBullet = (j: number, focusPrev = false) => {
    set({ bullets: g.bullets.filter((_, i) => i !== j) });
    if (focusPrev && j > 0) setFocus(`[data-bi="${j - 1}"]`);
  };
  const setRow = (j: number, patch: Partial<Line>) => set({ rows: g.rows.map((r, i) => (i === j ? { ...r, ...patch } : r)) });
  const addRow = (r: Line, focusField: "label" | "price") => {
    set({ rows: [...g.rows, r] });
    setFocus(`[data-r="${g.rows.length}"][data-f="${focusField}"]`);
  };

  return (
    <div ref={box} className={cn("rounded-xl border border-border bg-card overflow-hidden transition-shadow focus-within:shadow-md focus-within:border-primary/40", !g.on && "bg-muted/50")}>
      <div className="flex items-center gap-2.5 p-2.5 pl-3">
        {index != null ? (
          <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold", g.on ? "bg-primary text-primary-foreground" : "bg-border text-muted-foreground")}>{index + 1}</span>
        ) : null}
        <Input
          data-title
          value={g.title}
          onChange={(e) => set({ title: e.target.value })}
          onBlur={(e) => onTitleCommit?.(e.target.value)}
          list="dl-items"
          placeholder="ชื่อรายการ เช่น พัฒนาระบบสมาชิก"
          aria-label={`ชื่อรายการ${index != null ? "ที่ " + (index + 1) : ""}`}
          className={cn("font-medium", !g.on && "opacity-60")}
        />
        {onToggleCollapse ? (
          <Button variant="ghost" size="icon-sm" onClick={onToggleCollapse} aria-expanded={!collapsed} aria-label={collapsed ? "ขยาย" : "ย่อ"}>
            {collapsed ? <ChevronRight /> : <ChevronDown />}
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pl-[52px] text-[13px] text-muted-foreground">
        {showToggle ? (
          <label className="inline-flex items-center gap-2 cursor-pointer text-foreground/80">
            <Switch checked={g.on} onCheckedChange={(on) => set({ on })} aria-label="แสดงในเอกสาร" />
            {g.on ? "แสดงในเอกสาร" : "ซ่อนจากเอกสาร"}
          </label>
        ) : (
          <span />
        )}
        <span>
          รวม <b className="text-foreground text-[15px] tabular-nums">{fmt(groupSum(g))}</b>
        </span>
      </div>

      {!collapsed ? (
        <div className={cn("border-t border-border bg-background/40 px-3 sm:px-4 pb-4", !g.on && "opacity-60")}>
          <SectionLabel title="ราคา" hint="ไม่มีจำนวน ใส่แค่ราคาก็ได้" />
          <PriceRow qty={g.qty} price={g.price} onQty={(qty) => set({ qty })} onPrice={(price) => set({ price })} />

          <SectionLabel title="รายละเอียด" hint="แสดงเป็นข้อ ๆ ใต้ชื่อ · Enter = ข้อถัดไป" />
          <div className="grid gap-1.5">
            {g.bullets.map((b, j) => (
              <div key={j} className="grid grid-cols-[10px_minmax(0,1fr)_32px] items-center gap-2">
                <span className="text-muted-foreground">•</span>
                <Input
                  data-bi={j}
                  value={b}
                  placeholder={`รายละเอียดข้อที่ ${j + 1}`}
                  aria-label={`รายละเอียดข้อที่ ${j + 1}`}
                  className="h-9"
                  onChange={(e) => setBullet(j, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      insertBullet(j + 1);
                    } else if (e.key === "Backspace" && b === "") {
                      e.preventDefault();
                      removeBullet(j, true);
                    }
                  }}
                  onPaste={(e) => {
                    const tx = e.clipboardData.getData("text");
                    if (!/\n/.test(tx)) return;
                    e.preventDefault();
                    const parts = tx.split(/\r?\n/).map((x) => x.replace(/^\s*[-•*·]\s*/, "").trim()).filter(Boolean);
                    const a = [...g.bullets];
                    if (b) a.splice(j + 1, 0, ...parts);
                    else a.splice(j, 1, ...parts);
                    set({ bullets: a });
                    setFocus(`[data-bi="${(b ? j + 1 : j) + parts.length - 1}"]`);
                  }}
                />
                <Button variant="ghost" size="icon-sm" onClick={() => removeBullet(j)} aria-label="ลบข้อนี้" className="text-muted-foreground hover:text-danger">
                  <X />
                </Button>
              </div>
            ))}
          </div>
          <Button variant="dashed" size="sm" className="mt-2" onClick={() => insertBullet(g.bullets.length)}>
            <Plus /> เพิ่มรายละเอียด
          </Button>

          <SectionLabel title="ค่าใช้จ่ายแยกบรรทัด" hint="เช่น ค่าทดสอบระบบ คิดราคาแยก" />
          <div className="grid gap-2">
            {g.rows.map((r, j) => (
              <div key={j} className="rounded-lg border border-dashed border-border-strong bg-card p-2.5 grid gap-2">
                <div className="grid grid-cols-[minmax(0,1fr)_32px] gap-2 items-center">
                  <Input data-r={j} data-f="label" value={r.label} onChange={(e) => setRow(j, { label: e.target.value })} list="dl-rows" placeholder="ชื่อค่าใช้จ่าย" aria-label="ชื่อค่าใช้จ่าย" className="h-9" />
                  <Button variant="ghost" size="icon-sm" onClick={() => set({ rows: g.rows.filter((_, i) => i !== j) })} aria-label="ลบค่าใช้จ่ายนี้" className="text-muted-foreground hover:text-danger">
                    <X />
                  </Button>
                </div>
                <PriceRow qty={r.qty} price={r.price} onQty={(qty) => setRow(j, { qty })} onPrice={(price) => setRow(j, { price })} priceAttrs={{ "data-r": j, "data-f": "price" }} />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <Button variant="dashed" size="sm" onClick={() => addRow({ label: "", qty: "", price: "" }, "label")}>
              <Plus /> เพิ่มค่าใช้จ่ายแยก
            </Button>
            {quickLabels.map((l) => (
              <Button key={l} variant="dashed" size="sm" onClick={() => addRow({ label: l, qty: "1", price: "" }, "price")}>
                <Plus /> {shortL(l)}
              </Button>
            ))}
          </div>

          {onMove || onDuplicate || onDelete || onSaveToLibrary ? (
            <div className="flex flex-wrap items-center gap-1.5 mt-4 pt-3 border-t border-border">
              {onMove ? (
                <>
                  <Button variant="outline" size="sm" onClick={() => onMove(-1)} disabled={!index}>
                    <ArrowUp /> ขึ้น
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => onMove(1)} disabled={index == null || index >= count - 1}>
                    <ArrowDown /> ลง
                  </Button>
                </>
              ) : null}
              {onDuplicate ? (
                <Button variant="outline" size="sm" onClick={onDuplicate}>
                  <Copy /> คัดลอก
                </Button>
              ) : null}
              {onSaveToLibrary ? (
                <Button variant="outline" size="sm" onClick={onSaveToLibrary}>
                  <Star /> เก็บไว้ใช้ซ้ำ
                </Button>
              ) : null}
              {onDelete ? (
                <Button variant="ghost" size="sm" className="ml-auto text-danger hover:bg-danger/10" onClick={onDelete}>
                  <Trash2 /> ลบรายการ
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SectionLabel({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 mt-4 mb-1.5">
      <span className="text-[13px] font-semibold">{title}</span>
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </div>
  );
}

function PriceRow({ qty, price, onQty, onPrice, priceAttrs }: { qty: string; price: string; onQty: (v: string) => void; onPrice: (v: string) => void; priceAttrs?: Record<string, unknown> }) {
  return (
    <div className="grid grid-cols-[minmax(0,.8fr)_auto_minmax(0,1.3fr)_minmax(76px,auto)] items-end gap-2">
      <label className="grid gap-1 text-[11.5px] text-muted-foreground">
        จำนวน
        <Input value={qty} onChange={(e) => onQty(e.target.value)} inputMode="decimal" placeholder="1" className="h-9 tabular-nums" />
      </label>
      <span className="pb-2 text-muted-foreground">×</span>
      <label className="grid gap-1 text-[11.5px] text-muted-foreground">
        ราคาต่อหน่วย (บาท)
        <Input value={price} onChange={(e) => onPrice(e.target.value)} inputMode="decimal" placeholder="0" className="h-9 tabular-nums" {...priceAttrs} />
      </label>
      <span className="pb-2 text-right font-semibold tabular-nums whitespace-nowrap">= {netTxt(qty, price)}</span>
    </div>
  );
}
