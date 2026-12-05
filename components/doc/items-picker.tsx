"use client";
import { useMemo, useState } from "react";
import { Package, Plus, Search } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmt, groupSum, has } from "@/lib/doc";
import type { Item } from "@/lib/types";

export function ItemsPicker({ open, onOpenChange, items, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; items: Item[]; onAdd: (i: Item) => void }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter((i) => !s || i.title.toLowerCase().includes(s) || i.bullets.join(" ").toLowerCase().includes(s));
  }, [q, items]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="เลือกจากรายการที่เคยใช้" desc="กดเพิ่ม แล้วรายละเอียดกับราคาจะมาครบทั้งชุด">
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหารายการ" className="pl-9" aria-label="ค้นหารายการ" />
        </div>
        {!shown.length ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            <Package className="mx-auto size-8 opacity-50 mb-2" />
            {items.length ? "ไม่พบรายการ" : "ยังไม่มีรายการที่เก็บไว้ — กด “เก็บไว้ใช้ซ้ำ” ที่รายการไหนก็ได้ หรือเพิ่มที่หน้า สินค้า / บริการ"}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {shown.map((it) => {
              const nb = it.bullets.filter(has).length;
              return (
                <div key={it.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{it.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {[nb ? `${nb} ข้อรายละเอียด` : "", it.rows.length ? `${it.rows.length} ค่าใช้จ่ายแยก` : "", `รวม ${fmt(groupSum(it))}`].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <Button size="sm" onClick={() => onAdd(it)}>
                    <Plus /> เพิ่ม
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
