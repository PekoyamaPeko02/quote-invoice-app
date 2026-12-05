"use client";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { MapPin, Pencil, Phone, Plus, Search, Trash2, Users } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { thaiError } from "@/lib/data/store";
import { has } from "@/lib/doc";
import type { Customer } from "@/lib/types";

const empty = (): Omit<Customer, "id"> & { id?: string } => ({ name: "", addr: "", phone: "", email: "", taxId: "", note: "", lastJob: "" });

export default function CustomersPage() {
  const { store } = useApp();
  const [list, setList] = useState<Customer[] | null>(null);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<(Omit<Customer, "id"> & { id?: string }) | null>(null);
  const [del, setDel] = useState<Customer | null>(null);

  useEffect(() => {
    store.listCustomers().then(setList).catch((e) => toast.error(thaiError(e)));
  }, [store]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (list || []).filter((c) => !s || [c.name, c.addr, c.phone, c.email].join(" ").toLowerCase().includes(s));
  }, [list, q]);

  const save = async () => {
    if (!edit || !has(edit.name)) return toast.error("ใส่ชื่อลูกค้าก่อน");
    try {
      const c = await store.upsertCustomer(edit);
      setList((l) => [c, ...(l || []).filter((x) => x.id !== c.id)]);
      toast.success("บันทึกลูกค้าแล้ว");
      setEdit(null);
    } catch (e) {
      toast.error(thaiError(e));
    }
  };
  const remove = async () => {
    if (!del) return;
    try {
      await store.deleteCustomer(del.id);
      setList((l) => (l || []).filter((x) => x.id !== del.id));
      toast.success("ลบลูกค้าแล้ว");
    } catch (e) {
      toast.error(thaiError(e));
    }
    setDel(null);
  };
  const set = (p: Partial<Customer>) => setEdit((e) => (e ? { ...e, ...p } : e));

  return (
    <>
      <PageHeader title="ลูกค้า" desc="รายชื่อที่ใช้เติมข้อมูลในเอกสารอัตโนมัติ ลูกค้าใหม่จะถูกเพิ่มเองเมื่อบันทึกเอกสาร">
        <Button onClick={() => setEdit(empty())}>
          <Plus /> เพิ่มลูกค้า
        </Button>
      </PageHeader>
      <div className="relative max-w-sm mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อ ที่อยู่ เบอร์โทร" className="pl-9" aria-label="ค้นหาลูกค้า" />
      </div>
      {list === null ? (
        <div className="text-muted-foreground p-6">กำลังโหลด…</div>
      ) : !shown.length ? (
        <Card className="p-12 text-center">
          <Users className="mx-auto size-10 text-muted-foreground/60" />
          <div className="font-semibold mt-3">{list.length ? "ไม่พบลูกค้าที่ค้นหา" : "ยังไม่มีลูกค้า"}</div>
          <p className="text-sm text-muted-foreground mt-1">เพิ่มเอง หรือพิมพ์ชื่อลูกค้าในเอกสารแล้วกดบันทึก</p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((c) => (
            <Card key={c.id} className="p-4 flex flex-col">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary font-semibold">{c.name.trim().charAt(0) || "?"}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold truncate">{c.name}</div>
                  {c.lastJob ? <div className="text-xs text-muted-foreground truncate">งานล่าสุด: {c.lastJob}</div> : null}
                </div>
              </div>
              <div className="mt-3 space-y-1 text-[13px] text-muted-foreground flex-1">
                {c.addr ? (
                  <div className="flex gap-2">
                    <MapPin className="size-3.5 mt-0.5 shrink-0" />
                    <span className="line-clamp-2 whitespace-pre-line">{c.addr}</span>
                  </div>
                ) : null}
                {c.phone ? (
                  <div className="flex gap-2 items-center">
                    <Phone className="size-3.5 shrink-0" />
                    {c.phone}
                  </div>
                ) : null}
              </div>
              <div className="flex gap-1.5 mt-3 pt-3 border-t border-border">
                <Button variant="outline" size="sm" onClick={() => setEdit({ ...c })}>
                  <Pencil /> แก้ไข
                </Button>
                <Button variant="ghost" size="sm" className="ml-auto text-danger hover:bg-danger/10" onClick={() => setDel(c)}>
                  <Trash2 /> ลบ
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        {edit ? (
          <DialogContent
            title={edit.id ? "แก้ไขลูกค้า" : "เพิ่มลูกค้า"}
            footer={
              <>
                <Button variant="outline" onClick={() => setEdit(null)}>
                  ยกเลิก
                </Button>
                <Button onClick={save}>บันทึก</Button>
              </>
            }
          >
            <div className="grid gap-3">
              <Field label="ชื่อลูกค้า / บริษัท">
                <Input autoFocus value={edit.name} onChange={(e) => set({ name: e.target.value })} />
              </Field>
              <Field label="ที่อยู่">
                <Textarea rows={3} value={edit.addr} onChange={(e) => set({ addr: e.target.value })} />
              </Field>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="โทร">
                  <Input value={edit.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" />
                </Field>
                <Field label="อีเมล">
                  <Input value={edit.email} onChange={(e) => set({ email: e.target.value })} inputMode="email" />
                </Field>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="เลขประจำตัวผู้เสียภาษี">
                  <Input value={edit.taxId} onChange={(e) => set({ taxId: e.target.value })} inputMode="numeric" />
                </Field>
                <Field label="ชื่องานล่าสุด" hint="เติมให้อัตโนมัติในเอกสารใหม่">
                  <Input value={edit.lastJob} onChange={(e) => set({ lastJob: e.target.value })} />
                </Field>
              </div>
              <Field label="โน้ต (ไม่แสดงในเอกสาร)">
                <Textarea rows={2} value={edit.note} onChange={(e) => set({ note: e.target.value })} />
              </Field>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent
          title="ลบลูกค้านี้?"
          desc={`${del?.name || ""} — เอกสารเดิมยังอยู่ครบ แค่จะไม่ขึ้นให้เลือกอีก`}
          footer={
            <>
              <Button variant="outline" onClick={() => setDel(null)}>
                ยกเลิก
              </Button>
              <Button variant="destructive" onClick={remove}>
                ลบลูกค้า
              </Button>
            </>
          }
        />
      </Dialog>
    </>
  );
}
