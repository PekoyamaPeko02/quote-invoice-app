"use client";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { PageHeader } from "@/components/page-header";
import { GroupEditor } from "@/components/doc/group-editor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { thaiError } from "@/lib/data/store";
import { blankGroup, fmt, groupFrom, groupSum, has } from "@/lib/doc";
import type { Group, Item } from "@/lib/types";

export default function ItemsPage() {
  const { store } = useApp();
  const [list, setList] = useState<Item[] | null>(null);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<{ id?: string; g: Group } | null>(null);
  const [del, setDel] = useState<Item | null>(null);

  useEffect(() => {
    store.listItems().then(setList).catch((e) => toast.error(thaiError(e)));
  }, [store]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (list || []).filter((i) => !s || [i.title, ...i.bullets].join(" ").toLowerCase().includes(s));
  }, [list, q]);

  const save = async () => {
    if (!edit) return;
    const g = edit.g;
    if (!has(g.title)) return toast.error("ใส่ชื่อรายการก่อน");
    try {
      const it = await store.upsertItem({ id: edit.id, title: g.title, bullets: g.bullets.filter(has), qty: g.qty, price: g.price, rows: g.rows.filter((r) => has(r.label) || has(r.price)) });
      setList((l) => [it, ...(l || []).filter((x) => x.id !== it.id)]);
      toast.success("บันทึกรายการแล้ว");
      setEdit(null);
    } catch (e) {
      toast.error(thaiError(e));
    }
  };
  const remove = async () => {
    if (!del) return;
    try {
      await store.deleteItem(del.id);
      setList((l) => (l || []).filter((x) => x.id !== del.id));
      toast.success("ลบรายการแล้ว");
    } catch (e) {
      toast.error(thaiError(e));
    }
    setDel(null);
  };

  return (
    <>
      <PageHeader title="สินค้า / บริการ" desc="รายการที่ใช้บ่อย เลือกใส่เอกสารได้ในคลิกเดียว พร้อมรายละเอียดและราคา">
        <Button onClick={() => setEdit({ g: blankGroup() })}>
          <Plus /> เพิ่มรายการ
        </Button>
      </PageHeader>
      <div className="relative max-w-sm mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหารายการ" className="pl-9" aria-label="ค้นหารายการ" />
      </div>
      {list === null ? (
        <div className="text-muted-foreground p-6">กำลังโหลด…</div>
      ) : !shown.length ? (
        <Card className="p-12 text-center">
          <Package className="mx-auto size-10 text-muted-foreground/60" />
          <div className="font-semibold mt-3">{list.length ? "ไม่พบรายการที่ค้นหา" : "ยังไม่มีรายการ"}</div>
          <p className="text-sm text-muted-foreground mt-1">เพิ่มที่นี่ หรือกด “เก็บไว้ใช้ซ้ำ” ในหน้าแก้ไขเอกสาร</p>
        </Card>
      ) : (
        <Card className="divide-y divide-border">
          {shown.map((it) => (
            <div key={it.id} className="flex flex-wrap items-center gap-3 p-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <Package className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-medium">{it.title}</div>
                <div className="text-xs text-muted-foreground line-clamp-1">
                  {[it.bullets.filter(has).slice(0, 2).join(" · "), it.rows.map((r) => r.label).filter(has).join(", ")].filter(Boolean).join(" · ") || "ไม่มีรายละเอียด"}
                </div>
              </div>
              <div className="font-semibold tabular-nums">{fmt(groupSum(it))}</div>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" onClick={() => setEdit({ id: it.id, g: groupFrom(it) })}>
                  <Pencil /> แก้ไข
                </Button>
                <Button variant="ghost" size="icon-sm" className="text-danger hover:bg-danger/10" onClick={() => setDel(it)} aria-label="ลบ">
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        {edit ? (
          <DialogContent
            title={edit.id ? "แก้ไขรายการ" : "เพิ่มรายการ"}
            className="w-[min(720px,calc(100vw-24px))]"
            footer={
              <>
                <Button variant="outline" onClick={() => setEdit(null)}>
                  ยกเลิก
                </Button>
                <Button onClick={save}>บันทึก</Button>
              </>
            }
          >
            <GroupEditor g={edit.g} showToggle={false} onChange={(g) => setEdit((e) => (e ? { ...e, g } : e))} autoFocusTitle />
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent
          title="ลบรายการนี้?"
          desc={`${del?.title || ""} — เอกสารที่ใช้ไปแล้วไม่เปลี่ยน`}
          footer={
            <>
              <Button variant="outline" onClick={() => setDel(null)}>
                ยกเลิก
              </Button>
              <Button variant="destructive" onClick={remove}>
                ลบรายการ
              </Button>
            </>
          }
        />
      </Dialog>
    </>
  );
}
