"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, Upload } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { thaiError } from "@/lib/data/store";
import { BANKS, COLORS, FONTS, QTY_HEADS, TYPES, groupFrom, normalizeDoc, uid } from "@/lib/doc";
import { saveBlob } from "@/lib/pdf";
import type { Business, Doc, DocType } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const { business, setBusiness, store } = useApp();
  const [b, setB] = useState<Business>(business);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => setB(business), [business]);

  const dirty = JSON.stringify(b) !== JSON.stringify(business);
  const up = (fn: (x: Business) => void) =>
    setB((p) => {
      const n = structuredClone(p);
      fn(n);
      return n;
    });

  const save = async () => {
    setSaving(true);
    try {
      await setBusiness(b);
      toast.success("บันทึกข้อมูลธุรกิจแล้ว เอกสารใหม่จะใช้ข้อมูลนี้");
    } catch (e) {
      toast.error(thaiError(e));
    }
    setSaving(false);
  };

  const exportAll = async () => {
    setBusy("export");
    try {
      const [sum, customers, items] = await Promise.all([store.listDocs(), store.listCustomers(), store.listItems()]);
      const docs: Doc[] = [];
      for (const s of sum) {
        const d = await store.getDoc(s.id);
        if (d) docs.push(d);
      }
      saveBlob(new Blob([JSON.stringify({ version: 2, business, customers, items, docs }, null, 1)], { type: "application/json" }), `ข้อมูลสำรอง-${new Date().toISOString().slice(0, 10)}.json`);
      toast.success(`ส่งออกแล้ว: เอกสาร ${docs.length} ใบ ลูกค้า ${customers.length} ราย`);
    } catch (e) {
      toast.error(thaiError(e));
    }
    setBusy("");
  };

  /** Accepts this app's backup (version 2) and the backup file of the first single-page version. */
  const importFile = async (f: File) => {
    setBusy("import");
    let nDocs = 0,
      nCus = 0,
      nItems = 0,
      skipped = 0;
    try {
      const j = JSON.parse(await f.text());
      const legacy = j.S || j.DOCS;
      const customers: Record<string, string>[] = legacy ? j.S?.customers || [] : j.customers || [];
      const items: Record<string, unknown>[] = legacy ? j.S?.items || [] : j.items || [];
      const docs: Partial<Doc>[] = legacy ? j.DOCS || [] : j.docs || [];
      if (legacy && j.S?.profiles?.[0] && !business.issuer.name) {
        const p = j.S.profiles[0];
        const nb = structuredClone(business);
        nb.issuer = { ...nb.issuer, name: p.name || "", addr: p.addr || "", phone: p.phone || "", email: p.email || "" };
        nb.pay = { ...nb.pay, bank: p.bank || "", accName: p.accName || "", accNo: p.accNo || "" };
        await setBusiness(nb);
      } else if (!legacy && j.business && !business.issuer.name) await setBusiness({ ...business, ...j.business });
      for (const c of customers) {
        if (!c.name) continue;
        await store.upsertCustomer({ name: c.name, addr: c.addr || "", phone: c.phone || "", email: c.email || "", taxId: c.taxId || "", note: c.note || "", lastJob: c.lastJob || c.job || "" });
        nCus++;
      }
      for (const it of items) {
        const g = groupFrom(it as never);
        if (!g.title) continue;
        await store.upsertItem({ title: g.title, bullets: g.bullets, qty: g.qty, price: g.price, rows: g.rows });
        nItems++;
      }
      for (const raw of docs) {
        const d = normalizeDoc({ ...raw, id: uid() } as Doc, business);
        try {
          await store.saveDoc(d);
          nDocs++;
        } catch {
          try {
            await store.saveDoc({ ...d, no: d.no ? d.no + "-นำเข้า" : "" });
            nDocs++;
          } catch {
            skipped++;
          }
        }
      }
      toast.success(`นำเข้าแล้ว: เอกสาร ${nDocs} ใบ ลูกค้า ${nCus} ราย รายการ ${nItems} รายการ${skipped ? ` (ข้าม ${skipped})` : ""}`);
    } catch (e) {
      toast.error("นำเข้าไม่สำเร็จ: " + thaiError(e));
    }
    setBusy("");
  };

  return (
    <>
      <PageHeader title="ตั้งค่าธุรกิจ" desc="ข้อมูลนี้จะเติมลงเอกสารใหม่ทุกใบโดยอัตโนมัติ">
        <Button onClick={save} disabled={!dirty || saving}>
          {saving ? <Loader2 className="animate-spin" /> : null} บันทึกการตั้งค่า
        </Button>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-2 items-start">
        <Card>
          <CardHeader title="ข้อมูลผู้ออกใบ" desc="แสดงที่หัวเอกสาร" />
          <CardBody className="grid gap-3">
            <Field label="ชื่อ / ชื่อบริษัท">
              <Input value={b.issuer.name} onChange={(e) => up((x) => void (x.issuer.name = e.target.value))} placeholder="เช่น นางสาวญาณิศา เทพยศ" />
            </Field>
            <Field label="ที่อยู่">
              <Textarea rows={2} value={b.issuer.addr} onChange={(e) => up((x) => void (x.issuer.addr = e.target.value))} />
            </Field>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="โทร">
                <Input value={b.issuer.phone} onChange={(e) => up((x) => void (x.issuer.phone = e.target.value))} inputMode="tel" />
              </Field>
              <Field label="อีเมล">
                <Input value={b.issuer.email} onChange={(e) => up((x) => void (x.issuer.email = e.target.value))} inputMode="email" />
              </Field>
            </div>
            <Field label="เลขประจำตัวผู้เสียภาษี (ถ้ามี)">
              <Input value={b.issuer.taxId} onChange={(e) => up((x) => void (x.issuer.taxId = e.target.value))} inputMode="numeric" />
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="ช่องทางชำระเงิน" desc="แสดงที่แถบท้ายเอกสาร" />
          <CardBody className="grid gap-3">
            <Field label="หัวข้อ">
              <Input value={b.pay.label} onChange={(e) => up((x) => void (x.pay.label = e.target.value))} />
            </Field>
            <Field label="ธนาคาร">
              <Input value={b.pay.bank} onChange={(e) => up((x) => void (x.pay.bank = e.target.value))} list="dl-bank-s" />
            </Field>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="ชื่อบัญชี">
                <Input value={b.pay.accName} onChange={(e) => up((x) => void (x.pay.accName = e.target.value))} />
              </Field>
              <Field label="เลขบัญชี">
                <Input value={b.pay.accNo} onChange={(e) => up((x) => void (x.pay.accNo = e.target.value))} />
              </Field>
            </div>
            <datalist id="dl-bank-s">
              {BANKS.map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="ค่าเริ่มต้นของเอกสาร" desc="ใช้กับเอกสารใหม่ แต่ละใบเปลี่ยนเองได้" />
          <CardBody className="grid gap-3">
            <div>
              <div className="text-sm font-medium text-foreground/80 mb-2">สีหลัก</div>
              <div className="flex flex-wrap items-center gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => up((x) => void (x.color = c))}
                    aria-label={`สี ${c}`}
                    className={cn("size-8 rounded-full cursor-pointer ring-offset-2 ring-offset-card", b.color === c ? "ring-2 ring-foreground" : "ring-1 ring-border")}
                    style={{ background: c }}
                  />
                ))}
                <label className="relative size-8 rounded-full ring-1 ring-border overflow-hidden cursor-pointer" title="เลือกสีเอง">
                  <input type="color" value={b.color} onChange={(e) => up((x) => void (x.color = e.target.value))} className="absolute -inset-2 size-12 cursor-pointer" aria-label="เลือกสีเอง" />
                </label>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="ฟอนต์">
                <Select value={b.font} onChange={(e) => up((x) => void (x.font = e.target.value))}>
                  {FONTS.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </Select>
              </Field>
              <Field label="รูปแบบวันที่">
                <Select value={b.dateFmt} onChange={(e) => up((x) => void (x.dateFmt = e.target.value as Business["dateFmt"]))}>
                  <option value="short">05/10/69</option>
                  <option value="long">5 ต.ค. 2569</option>
                </Select>
              </Field>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="หัวคอลัมน์จำนวน">
                <Input value={b.qtyHead} onChange={(e) => up((x) => void (x.qtyHead = e.target.value))} list="dl-heads-s" />
              </Field>
              <Field label="คำลงท้าย">
                <Input value={b.closing} onChange={(e) => up((x) => void (x.closing = e.target.value))} />
              </Field>
            </div>
            <datalist id="dl-heads-s">
              {QTY_HEADS.map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
            <div>
              <div className="text-sm font-medium text-foreground/80 mb-2">ตัวนำหน้าเลขที่เอกสาร</div>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(TYPES) as DocType[]).map((t) => (
                  <Field key={t} label={<span className="text-xs text-muted-foreground font-normal">{TYPES[t].th}</span>}>
                    <Input value={b.prefixes[t]} onChange={(e) => up((x) => void (x.prefixes[t] = e.target.value.toUpperCase()))} />
                  </Field>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-2">ตัวอย่าง: {b.prefixes.quote}2569-001</p>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="สำรองและย้ายข้อมูล" desc="ส่งออกทุกอย่างเป็นไฟล์ หรือนำเข้าจากไฟล์สำรองของเวอร์ชันแรก (.json)" />
          <CardBody className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportAll} disabled={!!busy}>
              {busy === "export" ? <Loader2 className="animate-spin" /> : <Download />} ส่งออกข้อมูลทั้งหมด
            </Button>
            <Button variant="outline" onClick={() => file.current?.click()} disabled={!!busy}>
              {busy === "import" ? <Loader2 className="animate-spin" /> : <Upload />} นำเข้าจากไฟล์
            </Button>
            <input
              ref={file}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importFile(f);
                e.target.value = "";
              }}
            />
          </CardBody>
        </Card>
      </div>

      {dirty ? (
        <div className="sticky bottom-4 mt-6 flex justify-end">
          <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5 shadow-lg">
            <span className="text-sm text-muted-foreground">มีการแก้ไขที่ยังไม่บันทึก</span>
            <Button size="sm" variant="ghost" onClick={() => setB(business)}>
              ยกเลิก
            </Button>
            <Button size="sm" onClick={save} disabled={saving}>
              บันทึก
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
