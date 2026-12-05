"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft, Check, ChevronDown, CircleDashed, Cloud, Copy, Download, FileText, Hash, Loader2, Printer, Receipt, RefreshCw, Save, UserPlus, Undo2, Eye, PencilLine,
} from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Preview } from "@/components/doc/preview";
import { GroupEditor } from "@/components/doc/group-editor";
import { CustomerPicker } from "@/components/doc/customer-picker";
import { ItemsPicker } from "@/components/doc/items-picker";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/dropdown";
import { BANKS, COLORS, FONTS, PAY_METHODS, QTY_HEADS, STATUS, TYPES, blankGroup, calc, fmt, groupFromItem, has, isEmptyGroup, uid } from "@/lib/doc";
import { deriveDoc } from "@/lib/new-doc";
import { downloadPdf } from "@/lib/pdf";
import { thaiError } from "@/lib/data/store";
import type { Customer, Doc, DocStatus, Group, Item } from "@/lib/types";
import { cn } from "@/lib/utils";

type SaveState = "saved" | "dirty" | "saving" | "error";

export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { store, business } = useApp();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [missing, setMissing] = useState(false);
  const [save, setSave] = useState<SaveState>("saved");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [picker, setPicker] = useState(false);
  const [newGroupId, setNewGroupId] = useState<string | null>(null);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [pdfBusy, setPdfBusy] = useState(false);
  const latest = useRef<Doc | null>(null);
  latest.current = doc;

  /* ---------- load ---------- */
  useEffect(() => {
    let live = true;
    Promise.all([store.getDoc(id), store.listCustomers(), store.listItems()])
      .then(([d, cs, its]) => {
        if (!live) return;
        if (!d) setMissing(true);
        else setDoc(d);
        setCustomers(cs);
        setItems(its);
      })
      .catch((e) => toast.error(thaiError(e)));
    return () => {
      live = false;
    };
  }, [id, store]);

  /* ---------- edit + autosave ---------- */
  const mut = useCallback((fn: (d: Doc) => void) => {
    setDoc((prev) => {
      if (!prev) return prev;
      const n = structuredClone(prev);
      fn(n);
      n.updatedAt = new Date().toISOString();
      return n;
    });
    setSave("dirty");
  }, []);

  const flush = useCallback(async () => {
    const d = latest.current;
    if (!d) return false;
    setSave("saving");
    try {
      await store.saveDoc(d);
      setSave((s) => (latest.current === d ? "saved" : s === "saving" ? "dirty" : s));
      return true;
    } catch (e) {
      setSave("error");
      toast.error("บันทึกไม่สำเร็จ: " + thaiError(e));
      return false;
    }
  }, [store]);

  useEffect(() => {
    if (save !== "dirty") return;
    const t = setTimeout(flush, 900);
    return () => clearTimeout(t);
  }, [save, doc, flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save === "dirty" || save === "saving") e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);

  /* ---------- customers ---------- */
  const learnCustomer = useCallback(async () => {
    const d = latest.current;
    if (!d || !has(d.customer.name)) return;
    const linked = customers.find((c) => c.id === d.customerId);
    const sameAsLinked = linked && linked.name.trim() === d.customer.name.trim();
    const c = await store.upsertCustomer({
      id: sameAsLinked ? linked!.id : undefined,
      name: d.customer.name,
      addr: d.customer.addr,
      phone: d.customer.phone,
      email: d.customer.email,
      taxId: d.customer.taxId,
      note: linked?.note || "",
      lastJob: d.job || linked?.lastJob || "",
    });
    setCustomers((cs) => [c, ...cs.filter((x) => x.id !== c.id)]);
    if (d.customerId !== c.id) mut((x) => void (x.customerId = c.id));
  }, [customers, store, mut]);

  const pickCustomer = (c: Customer) =>
    mut((d) => {
      d.customerId = c.id;
      d.customer = { name: c.name, addr: c.addr, phone: c.phone, email: c.email, taxId: c.taxId };
      if (!has(d.job) && has(c.lastJob)) d.job = c.lastJob;
    });

  /* ---------- actions ---------- */
  const saveNow = async () => {
    try {
      await learnCustomer();
    } catch (e) {
      toast.error(thaiError(e));
    }
    if (await flush()) toast.success("บันทึกแล้ว");
  };

  const setStatus = async (s: DocStatus) => {
    mut((d) => void (d.status = s));
    toast.success(`เปลี่ยนสถานะเป็น “${STATUS[s].th}”`);
  };

  const derive = async (type: Doc["type"]) => {
    if (!doc) return;
    try {
      await learnCustomer();
      await flush();
      const { doc: n, label } = await deriveDoc(store, latest.current!, type);
      toast.success(type === doc.type ? "ทำสำเนาแล้ว" : `สร้าง${label}แล้ว (เฉพาะรายการที่แสดงในเอกสาร)`);
      router.push(`/documents/${n.id}`);
    } catch (e) {
      toast.error(thaiError(e));
    }
  };

  const newNumber = async () => {
    if (!doc) return;
    try {
      const no = await store.nextNo(doc.type, doc.date);
      mut((d) => void (d.no = no));
    } catch (e) {
      toast.error(thaiError(e));
    }
  };

  const pdf = async () => {
    if (!doc) return;
    setPdfBusy(true);
    try {
      learnCustomer().catch(() => {});
      await downloadPdf(doc);
      toast.success("ดาวน์โหลด PDF แล้ว");
    } catch (e) {
      toast.error("สร้าง PDF ไม่สำเร็จ ลองใช้ปุ่มพิมพ์ แล้วเลือก Save as PDF");
      console.error(e);
    }
    setPdfBusy(false);
  };

  const print = async () => {
    learnCustomer().catch(() => {});
    setTab("preview");
    await document.fonts?.ready;
    setTimeout(() => window.print(), 250);
  };

  /* ---------- groups ---------- */
  const setGroup = (i: number, g: Group) => mut((d) => void (d.groups[i] = g));
  const moveGroup = (i: number, dir: -1 | 1) =>
    mut((d) => {
      const j = i + dir;
      if (j < 0 || j >= d.groups.length) return;
      [d.groups[i], d.groups[j]] = [d.groups[j], d.groups[i]];
    });
  const addGroup = (g: Group = blankGroup()) => {
    mut((d) => {
      if (d.groups.length === 1 && isEmptyGroup(d.groups[0])) d.groups[0] = g;
      else d.groups.push(g);
    });
    setNewGroupId(g.id);
  };
  const deleteGroup = (i: number) => {
    const g = doc!.groups[i];
    mut((d) => {
      d.groups.splice(i, 1);
      if (!d.groups.length) d.groups.push(blankGroup());
    });
    toast(`ลบ “${(g.title || "รายการที่ " + (i + 1)).slice(0, 30)}” แล้ว`, {
      action: {
        label: "เลิกทำ",
        onClick: () =>
          mut((d) => {
            if (d.groups.length === 1 && isEmptyGroup(d.groups[0])) d.groups.splice(0, 1);
            d.groups.splice(Math.min(i, d.groups.length), 0, g);
          }),
      },
      duration: 6000,
    });
  };
  const saveToLibrary = async (g: Group) => {
    if (!has(g.title)) return toast.error("ใส่ชื่อรายการก่อน");
    try {
      const it = await store.upsertItem({ title: g.title, bullets: g.bullets.filter(has), qty: g.qty, price: g.price, rows: g.rows });
      setItems((xs) => [it, ...xs.filter((x) => x.id !== it.id)]);
      toast.success(`เก็บ “${g.title.slice(0, 30)}” ไว้ใช้ซ้ำแล้ว`);
    } catch (e) {
      toast.error(thaiError(e));
    }
  };
  const titleCommit = (i: number, title: string) => {
    const it = items.find((x) => x.title.trim() === title.trim());
    const g = latest.current?.groups[i];
    if (it && g && !g.bullets.some(has) && !g.rows.length && !has(g.price)) {
      mut((d) => void (d.groups[i] = { ...groupFromItem(it), id: g.id, on: g.on }));
      toast.success("เติมรายละเอียดและราคาจากรายการที่เคยใช้แล้ว");
    }
  };

  const quickLabels = useMemo(() => {
    const ls = new Set<string>();
    items.forEach((i) => i.rows.forEach((r) => has(r.label) && ls.add(r.label.trim())));
    doc?.groups.forEach((g) => g.rows.forEach((r) => has(r.label) && ls.add(r.label.trim())));
    return [...new Set(["ค่าทดสอบระบบ", ...ls])].slice(0, 2);
  }, [items, doc?.groups]);
  const rowLabels = useMemo(() => [...new Set(items.flatMap((i) => i.rows.map((r) => r.label)).filter(has))], [items]);
  const jobs = useMemo(() => [...new Set(customers.map((c) => c.lastJob).filter(has))], [customers]);

  if (missing)
    return (
      <div className="p-10 text-center">
        <div className="font-semibold">ไม่พบเอกสารนี้</div>
        <Button variant="outline" className="mt-4" onClick={() => router.push("/documents")}>
          กลับไปหน้าเอกสาร
        </Button>
      </div>
    );
  if (!doc)
    return (
      <div className="flex items-center gap-2 p-10 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> กำลังเปิดเอกสาร…
      </div>
    );

  const T = TYPES[doc.type];
  const totals = calc(doc);
  const shownCount = doc.groups.filter((g) => g.on).length;
  const allCollapsed = doc.groups.every((g) => collapsed.has(g.id));

  return (
    <div className="flex flex-col lg:h-dvh print:block print:h-auto">
      {/* ---------- toolbar ---------- */}
      <header className="print:hidden sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-border bg-card/95 backdrop-blur px-3 sm:px-4 py-2.5">
        <Button variant="ghost" size="icon" onClick={() => router.push("/documents")} aria-label="กลับ">
          <ArrowLeft />
        </Button>
        <div className="min-w-0 mr-auto">
          <div className="flex items-center gap-2">
            <h1 className="font-display font-semibold truncate">{T.th}</h1>
            <span className="text-muted-foreground tabular-nums truncate">{doc.no}</span>
          </div>
          <SaveIndicator state={save} />
        </div>

        <Menu>
          <MenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5">
              <Badge tone={STATUS[doc.status].tone} className="px-1.5">
                {STATUS[doc.status].th}
              </Badge>
              <ChevronDown className="opacity-60" />
            </Button>
          </MenuTrigger>
          <MenuContent>
            <MenuLabel>สถานะเอกสาร</MenuLabel>
            {(Object.keys(STATUS) as DocStatus[]).map((s) => (
              <MenuItem key={s} onSelect={() => setStatus(s)}>
                {doc.status === s ? <Check /> : <CircleDashed className="opacity-0" />} {STATUS[s].th}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>

        <Menu>
          <MenuTrigger asChild>
            <Button variant="outline" size="sm">
              สร้างต่อ <ChevronDown className="opacity-60" />
            </Button>
          </MenuTrigger>
          <MenuContent>
            {doc.type === "quote" ? (
              <MenuItem onSelect={() => derive("invoice")}>
                <FileText /> สร้างใบวางบิลจากใบนี้
              </MenuItem>
            ) : null}
            {doc.type !== "receipt" ? (
              <MenuItem onSelect={() => derive("receipt")}>
                <Receipt /> สร้างใบเสร็จจากใบนี้
              </MenuItem>
            ) : null}
            {doc.type !== "receipt" ? <MenuSeparator /> : null}
            <MenuItem onSelect={() => derive(doc.type)}>
              <Copy /> ทำสำเนาเป็น{T.th}ใบใหม่
            </MenuItem>
          </MenuContent>
        </Menu>

        <Button variant="outline" size="sm" onClick={saveNow} disabled={save === "saving"}>
          <Save /> บันทึก
        </Button>
        <Button variant="outline" size="sm" onClick={print} title="พิมพ์ หรือเลือก Save as PDF (ข้อความคมชัด คัดลอกได้)">
          <Printer /> <span className="hidden sm:inline">พิมพ์</span>
        </Button>
        <Button size="sm" onClick={pdf} disabled={pdfBusy}>
          {pdfBusy ? <Loader2 className="animate-spin" /> : <Download />} PDF
        </Button>
      </header>

      {/* mobile tabs */}
      <div className="print:hidden lg:hidden grid grid-cols-2 gap-1 p-1 m-3 rounded-lg bg-muted">
        {(["edit", "preview"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("h-9 rounded-md text-sm flex items-center justify-center gap-1.5 cursor-pointer", tab === t ? "bg-card shadow-sm font-medium" : "text-muted-foreground")}>
            {t === "edit" ? <PencilLine className="size-4" /> : <Eye className="size-4" />}
            {t === "edit" ? "แก้ไข" : "ตัวอย่าง"}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 lg:grid lg:grid-cols-[minmax(380px,520px)_minmax(0,1fr)] print:block">
        {/* ---------- form ---------- */}
        <div className={cn("print:hidden lg:overflow-y-auto lg:border-r border-border px-3 sm:px-5 pb-24 pt-2 lg:pt-5 space-y-4", tab !== "edit" && "hidden lg:block")}>
          <Section title="รูปแบบเอกสาร">
            {doc.type === "quote" ? (
              <div className="grid grid-cols-2 gap-2 mb-4">
                {([
                  ["number", "แบบลำดับ", "1. 2. 3."],
                  ["check", "แบบติ๊กเลือก", "☐ ให้ลูกค้าเลือก"],
                ] as const).map(([k, label, sub]) => (
                  <button
                    key={k}
                    onClick={() => mut((d) => void (d.style = k))}
                    className={cn("rounded-lg border p-3 text-left cursor-pointer transition-colors", doc.style === k ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:bg-muted")}
                  >
                    <div className="text-sm font-medium">{label}</div>
                    <div className="text-xs text-muted-foreground">{sub}</div>
                  </button>
                ))}
              </div>
            ) : null}
            <div className="text-sm font-medium text-foreground/80 mb-2">สีเอกสาร</div>
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => mut((d) => void (d.color = c))}
                  aria-label={`สี ${c}`}
                  className={cn("size-7 rounded-full cursor-pointer ring-offset-2 ring-offset-card", doc.color === c ? "ring-2 ring-foreground" : "ring-1 ring-border")}
                  style={{ background: c }}
                />
              ))}
              <label className="relative size-7 rounded-full ring-1 ring-border overflow-hidden cursor-pointer" title="เลือกสีเอง">
                <input type="color" value={doc.color} onChange={(e) => mut((d) => void (d.color = e.target.value))} className="absolute -inset-2 size-12 cursor-pointer" aria-label="เลือกสีเอง" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ฟอนต์">
                <Select value={doc.font} onChange={(e) => mut((d) => void (d.font = e.target.value))}>
                  {FONTS.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </Select>
              </Field>
              <Field label="รูปแบบวันที่">
                <Select value={doc.dateFmt} onChange={(e) => mut((d) => void (d.dateFmt = e.target.value as Doc["dateFmt"]))}>
                  <option value="short">05/10/69</option>
                  <option value="long">5 ต.ค. 2569</option>
                </Select>
              </Field>
            </div>
          </Section>

          <Section title="ข้อมูลเอกสาร">
            <div className="grid grid-cols-2 gap-3">
              <Field label="เลขที่">
                <div className="flex gap-1.5">
                  <Input value={doc.no} onChange={(e) => mut((d) => void (d.no = e.target.value))} className="tabular-nums" />
                  <Button variant="outline" size="icon" onClick={newNumber} title="ออกเลขใหม่" aria-label="ออกเลขใหม่" className="shrink-0 h-10 w-10">
                    <RefreshCw />
                  </Button>
                </div>
              </Field>
              <Field label="วันที่">
                <Input type="date" value={doc.date} onChange={(e) => mut((d) => void (d.date = e.target.value))} />
              </Field>
            </div>
            <Field label="ชื่องาน" className="mt-3">
              <Input value={doc.job} onChange={(e) => mut((d) => void (d.job = e.target.value))} list="dl-jobs" placeholder="เช่น เว็บไซต์ร้านค้า" />
            </Field>
            {doc.type === "invoice" ? (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <Field label="กำหนดชำระ">
                  <Input type="date" value={doc.due} onChange={(e) => mut((d) => void (d.due = e.target.value))} />
                </Field>
                <Field label="อ้างอิงเลขที่">
                  <Input value={doc.ref} onChange={(e) => mut((d) => void (d.ref = e.target.value))} placeholder="เช่น QT2569-001" />
                </Field>
              </div>
            ) : null}
            {doc.type === "receipt" ? (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <Field label="วันที่รับเงิน">
                  <Input type="date" value={doc.paidDate} onChange={(e) => mut((d) => void (d.paidDate = e.target.value))} />
                </Field>
                <Field label="ชำระโดย">
                  <Input value={doc.payMethod} onChange={(e) => mut((d) => void (d.payMethod = e.target.value))} list="dl-paym" />
                </Field>
                <Field label="อ้างอิงเลขที่" className="col-span-2">
                  <Input value={doc.ref} onChange={(e) => mut((d) => void (d.ref = e.target.value))} placeholder="เช่น IV2569-001" />
                </Field>
              </div>
            ) : null}
          </Section>

          <Section title="ลูกค้า" desc="เลือกลูกค้าเดิม ที่อยู่และชื่องานล่าสุดจะเติมให้เอง">
            <Field label="นามลูกค้า">
              <CustomerPicker
                value={doc.customer.name}
                customers={customers}
                onChange={(v) =>
                  mut((d) => {
                    d.customer.name = v;
                  })
                }
                onPick={pickCustomer}
              />
            </Field>
            <Field label="ที่อยู่" className="mt-3">
              <Textarea rows={3} value={doc.customer.addr} onChange={(e) => mut((d) => void (d.customer.addr = e.target.value))} />
            </Field>
            <Field label="เลขประจำตัวผู้เสียภาษี (ถ้ามี)" className="mt-3">
              <Input value={doc.customer.taxId} onChange={(e) => mut((d) => void (d.customer.taxId = e.target.value))} inputMode="numeric" />
            </Field>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <Button variant="outline" size="sm" onClick={() => learnCustomer().then(() => toast.success("บันทึกลูกค้าแล้ว")).catch((e) => toast.error(thaiError(e)))} disabled={!has(doc.customer.name)}>
                <UserPlus /> บันทึกลูกค้านี้
              </Button>
              <span className="text-xs text-muted-foreground">
                {has(doc.customer.name) && !customers.some((c) => c.name.trim() === doc.customer.name.trim()) ? "ลูกค้าใหม่ จะถูกจำไว้เมื่อกดบันทึกหรือดาวน์โหลด" : ""}
              </span>
            </div>
          </Section>

          <section aria-label="รายการ">
            <div className="flex items-end justify-between gap-3 mb-2 px-1">
              <div>
                <h2 className="font-semibold">รายการ</h2>
                <p className="text-xs text-muted-foreground">
                  {doc.groups.length} รายการ · แสดงในเอกสาร {shownCount}
                </p>
              </div>
              <Button variant="link" size="sm" onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(doc.groups.map((g) => g.id)))}>
                {allCollapsed ? "ขยายทั้งหมด" : "ย่อทั้งหมด"}
              </Button>
            </div>
            <div className="space-y-3">
              {doc.groups.map((g, i) => (
                <GroupEditor
                  key={g.id}
                  g={g}
                  index={i}
                  count={doc.groups.length}
                  collapsed={collapsed.has(g.id)}
                  quickLabels={quickLabels}
                  autoFocusTitle={g.id === newGroupId}
                  onChange={(ng) => setGroup(i, ng)}
                  onToggleCollapse={() =>
                    setCollapsed((s) => {
                      const n = new Set(s);
                      if (n.has(g.id)) n.delete(g.id);
                      else n.add(g.id);
                      return n;
                    })
                  }
                  onMove={(dir) => moveGroup(i, dir)}
                  onDuplicate={() => {
                    const c = { ...structuredClone(g), id: uid() };
                    mut((d) => void d.groups.splice(i + 1, 0, c));
                    toast.success("คัดลอกรายการแล้ว");
                  }}
                  onDelete={() => deleteGroup(i)}
                  onSaveToLibrary={() => saveToLibrary(g)}
                  onTitleCommit={(t) => titleCommit(i, t)}
                />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <Button size="lg" onClick={() => addGroup()}>
                + เพิ่มรายการใหม่
              </Button>
              <Button size="lg" variant="outline" onClick={() => setPicker(true)}>
                เลือกจากที่เคยใช้ ({items.length})
              </Button>
            </div>
            <div className="mt-3 rounded-xl border border-border bg-card px-4 py-3 text-sm grid gap-1">
              <Row label="รวมทุกรายการ" value={fmt(totals.sub)} />
              {totals.disc > 0 ? <Row label="ส่วนลด" value={"−" + fmt(totals.disc)} /> : null}
              <Row label="ยอดสุทธิ" value={fmt(totals.total)} strong />
            </div>
          </section>

          <Section title="ส่วนลดและหมายเหตุ">
            <Field label="ข้อความส่วนลด">
              <Input value={doc.discount.label} onChange={(e) => mut((d) => void (d.discount.label = e.target.value))} placeholder="เช่น ส่วนลดพิเศษสำหรับลูกค้าเก่า" list="dl-disc" />
            </Field>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <Field label="ประเภท">
                <Select value={doc.discount.mode} onChange={(e) => mut((d) => void (d.discount.mode = e.target.value as "amt" | "pct"))}>
                  <option value="amt">จำนวนเงิน (บาท)</option>
                  <option value="pct">เปอร์เซ็นต์ (%)</option>
                </Select>
              </Field>
              <Field label="มูลค่า">
                <Input value={doc.discount.value} onChange={(e) => mut((d) => void (d.discount.value = e.target.value))} inputMode="decimal" placeholder="0" />
              </Field>
            </div>
            <Field label="หมายเหตุ (แสดงท้ายตาราง)" className="mt-3">
              <Textarea rows={3} value={doc.note} onChange={(e) => mut((d) => void (d.note = e.target.value))} />
            </Field>
          </Section>

          <Section title="ผู้ออกใบและการชำระเงิน" desc="ดึงมาจากตั้งค่าธุรกิจ แก้เฉพาะใบนี้ได้" defaultOpen={false}>
            <Button
              variant="outline"
              size="sm"
              className="mb-3"
              onClick={() =>
                mut((d) => {
                  d.issuer = { ...business.issuer };
                  d.pay = { ...business.pay };
                })
              }
            >
              <Undo2 /> ใช้ข้อมูลล่าสุดจากตั้งค่าธุรกิจ
            </Button>
            <Field label="ชื่อผู้ออกใบ">
              <Input value={doc.issuer.name} onChange={(e) => mut((d) => void (d.issuer.name = e.target.value))} />
            </Field>
            <Field label="ที่อยู่" className="mt-3">
              <Textarea rows={2} value={doc.issuer.addr} onChange={(e) => mut((d) => void (d.issuer.addr = e.target.value))} />
            </Field>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <Field label="โทร">
                <Input value={doc.issuer.phone} onChange={(e) => mut((d) => void (d.issuer.phone = e.target.value))} />
              </Field>
              <Field label="อีเมล">
                <Input value={doc.issuer.email} onChange={(e) => mut((d) => void (d.issuer.email = e.target.value))} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <Field label="ธนาคาร">
                <Input value={doc.pay.bank} onChange={(e) => mut((d) => void (d.pay.bank = e.target.value))} list="dl-bank" />
              </Field>
              <Field label="เลขบัญชี">
                <Input value={doc.pay.accNo} onChange={(e) => mut((d) => void (d.pay.accNo = e.target.value))} />
              </Field>
            </div>
            <Field label="ชื่อบัญชี" className="mt-3">
              <Input value={doc.pay.accName} onChange={(e) => mut((d) => void (d.pay.accName = e.target.value))} />
            </Field>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <Field label="คำลงท้าย">
                <Input value={doc.closing} onChange={(e) => mut((d) => void (d.closing = e.target.value))} />
              </Field>
              <Field label="วันที่ใต้ลายเซ็น" hint="เว้นว่าง = วันที่เอกสาร">
                <Input type="date" value={doc.signDate} onChange={(e) => mut((d) => void (d.signDate = e.target.value))} />
              </Field>
            </div>
            <Field label="หัวคอลัมน์จำนวนในตาราง" className="mt-3">
              <Input value={doc.qtyHead} onChange={(e) => mut((d) => void (d.qtyHead = e.target.value))} list="dl-heads" />
            </Field>
          </Section>
        </div>

        {/* ---------- preview ---------- */}
        <div className={cn("lg:overflow-y-auto bg-muted/60 px-3 sm:px-6 py-5 lg:py-8 print:bg-white print:p-0 print:overflow-visible print:block", tab !== "preview" && "hidden lg:block")}>
          <div className="mx-auto max-w-[794px] print:max-w-none print:mx-0">
            <Preview doc={doc} />
          </div>
        </div>
      </div>

      <ItemsPicker
        open={picker}
        onOpenChange={setPicker}
        items={items}
        onAdd={(it) => {
          addGroup(groupFromItem(it));
          setPicker(false);
          toast.success(`เพิ่ม “${it.title.slice(0, 30)}” แล้ว`);
        }}
      />

      <datalist id="dl-items">
        {items.map((i) => (
          <option key={i.id} value={i.title} />
        ))}
      </datalist>
      <datalist id="dl-rows">
        {rowLabels.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
      <datalist id="dl-jobs">
        {jobs.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
      <datalist id="dl-disc">
        <option value="ส่วนลดพิเศษสำหรับลูกค้าเก่า" />
        <option value="ส่วนลดพิเศษ" />
      </datalist>
      <datalist id="dl-bank">
        {BANKS.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
      <datalist id="dl-paym">
        {PAY_METHODS.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
      <datalist id="dl-heads">
        {QTY_HEADS.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
    </div>
  );
}

function Section({ title, desc, defaultOpen = true, children }: { title: string; desc?: string; defaultOpen?: boolean; children: React.ReactNode }) {
  return (
    <details open={defaultOpen} className="group rounded-xl border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <div>
          <div className="font-semibold text-[15px]">{title}</div>
          {desc ? <div className="text-xs text-muted-foreground mt-0.5">{desc}</div> : null}
        </div>
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3", strong && "text-base font-semibold text-primary pt-1 border-t border-border mt-1")}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const map = {
    saved: { icon: Cloud, text: "บันทึกอัตโนมัติแล้ว", cls: "text-muted-foreground" },
    dirty: { icon: Hash, text: "มีการแก้ไข…", cls: "text-muted-foreground" },
    saving: { icon: Loader2, text: "กำลังบันทึก…", cls: "text-muted-foreground" },
    error: { icon: Cloud, text: "บันทึกไม่สำเร็จ — กดบันทึกอีกครั้ง", cls: "text-danger" },
  }[state];
  const Icon = map.icon;
  return (
    <div className={cn("flex items-center gap-1 text-xs", map.cls)} aria-live="polite">
      <Icon className={cn("size-3", state === "saving" && "animate-spin")} /> {map.text}
    </div>
  );
}
