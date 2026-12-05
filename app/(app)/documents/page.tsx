"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, FilePlus2, FileText, MoreHorizontal, Plus, Receipt, ScrollText, Search, Trash2, ChevronDown } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/dropdown";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { STATUS, TYPES, fmt, thDate, has } from "@/lib/doc";
import { createDoc, deriveDoc } from "@/lib/new-doc";
import { thaiError } from "@/lib/data/store";
import type { DocSummary, DocType } from "@/lib/types";
import { cn } from "@/lib/utils";

const TYPE_ICON = { quote: ScrollText, invoice: FileText, receipt: Receipt };
const FILTERS: { key: "all" | DocType; label: string }[] = [
  { key: "all", label: "ทั้งหมด" },
  { key: "quote", label: "ใบเสนอราคา" },
  { key: "invoice", label: "ใบวางบิล" },
  { key: "receipt", label: "ใบเสร็จ" },
];

export default function DocumentsPage() {
  const { store, business } = useApp();
  const router = useRouter();
  const [docs, setDocs] = useState<DocSummary[] | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | DocType>("all");
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<DocSummary | null>(null);

  const load = () =>
    store
      .listDocs()
      .then(setDocs)
      .catch((e) => toast.error(thaiError(e)));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  const create = async (type: DocType) => {
    setBusy(true);
    try {
      const d = await createDoc(store, business, type);
      router.push(`/documents/${d.id}`);
    } catch (e) {
      toast.error(thaiError(e));
      setBusy(false);
    }
  };

  const duplicate = async (s: DocSummary) => {
    try {
      const src = await store.getDoc(s.id);
      if (!src) return;
      const { doc } = await deriveDoc(store, src, src.type);
      toast.success("ทำสำเนาแล้ว");
      router.push(`/documents/${doc.id}`);
    } catch (e) {
      toast.error(thaiError(e));
    }
  };

  const remove = async () => {
    if (!del) return;
    try {
      await store.deleteDoc(del.id);
      setDocs((x) => x?.filter((y) => y.id !== del.id) || null);
      toast.success("ลบเอกสารแล้ว");
    } catch (e) {
      toast.error(thaiError(e));
    }
    setDel(null);
  };

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (docs || []).filter((d) => (filter === "all" || d.type === filter) && (!s || [d.no, d.customerName, d.job].join(" ").toLowerCase().includes(s)));
  }, [docs, q, filter]);

  const stats = useMemo(() => {
    const ym = new Date().toISOString().slice(0, 7);
    const live = (docs || []).filter((d) => d.status !== "void");
    const sum = (a: DocSummary[]) => a.reduce((t, d) => t + d.total, 0);
    const quotes = live.filter((d) => d.type === "quote" && d.date.startsWith(ym));
    const unpaid = live.filter((d) => d.type === "invoice" && d.status !== "paid");
    const paid = live.filter((d) => d.type === "receipt" && d.date.startsWith(ym));
    return [
      { label: "เสนอราคาเดือนนี้", value: sum(quotes), sub: `${quotes.length} ใบ` },
      { label: "วางบิลรอชำระ", value: sum(unpaid), sub: `${unpaid.length} ใบ` },
      { label: "รับเงินเดือนนี้", value: sum(paid), sub: `${paid.length} ใบ` },
    ];
  }, [docs]);

  const NewMenu = (
    <Menu>
      <MenuTrigger asChild>
        <Button disabled={busy}>
          <Plus /> สร้างเอกสาร <ChevronDown className="opacity-70" />
        </Button>
      </MenuTrigger>
      <MenuContent>
        {(Object.keys(TYPES) as DocType[]).map((t) => {
          const Icon = TYPE_ICON[t];
          return (
            <MenuItem key={t} onSelect={() => create(t)}>
              <Icon /> {TYPES[t].th}
            </MenuItem>
          );
        })}
      </MenuContent>
    </Menu>
  );

  return (
    <>
      <PageHeader title="เอกสาร" desc="ใบเสนอราคา ใบวางบิล และใบเสร็จรับเงินทั้งหมด">
        {NewMenu}
      </PageHeader>

      {!has(business.issuer.name) ? (
        <Card className="mb-6 p-4 sm:p-5 flex flex-wrap items-center gap-4 border-primary/30 bg-primary/5">
          <div className="flex-1 min-w-60">
            <div className="font-semibold">เริ่มต้นใช้งาน: กรอกข้อมูลธุรกิจของคุณ</div>
            <p className="text-sm text-muted-foreground mt-0.5">ชื่อ ที่อยู่ เบอร์โทร และบัญชีธนาคาร จะเติมลงเอกสารทุกใบให้อัตโนมัติ</p>
          </div>
          <Button variant="outline" onClick={() => router.push("/settings")}>
            ไปที่ตั้งค่าธุรกิจ
          </Button>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        {stats.map((s) => (
          <Card key={s.label} className="p-4">
            <div className="text-[13px] text-muted-foreground">{s.label}</div>
            <div className="font-display text-2xl font-semibold mt-1 tabular-nums">{fmt(s.value).replace(".-", "")} <span className="text-sm font-normal text-muted-foreground">บาท</span></div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.sub}</div>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-3">
        <div className="inline-flex rounded-lg bg-muted p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn("rounded-md px-3 h-8 text-sm cursor-pointer whitespace-nowrap", filter === f.key ? "bg-card shadow-sm font-medium" : "text-muted-foreground hover:text-foreground")}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 min-w-52 max-w-sm ml-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาเลขที่ ลูกค้า ชื่องาน" className="pl-9" aria-label="ค้นหาเอกสาร" />
        </div>
      </div>

      <Card className="overflow-hidden">
        {docs === null ? (
          <div className="p-10 text-center text-muted-foreground">กำลังโหลด…</div>
        ) : !shown.length ? (
          <div className="p-10 sm:p-14 text-center">
            <FilePlus2 className="mx-auto size-10 text-muted-foreground/60" />
            <div className="font-semibold mt-3">{docs.length ? "ไม่พบเอกสารที่ค้นหา" : "ยังไม่มีเอกสาร"}</div>
            <p className="text-sm text-muted-foreground mt-1">{docs.length ? "ลองเปลี่ยนคำค้นหรือตัวกรอง" : "เริ่มจากใบเสนอราคาใบแรกได้เลย"}</p>
            {!docs.length ? (
              <Button className="mt-4" onClick={() => create("quote")} disabled={busy}>
                <Plus /> สร้างใบเสนอราคา
              </Button>
            ) : null}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="hidden md:table-header-group bg-muted/60 text-muted-foreground text-left">
              <tr>
                <th className="font-medium px-4 py-2.5">เลขที่</th>
                <th className="font-medium px-4 py-2.5">ลูกค้า / ชื่องาน</th>
                <th className="font-medium px-4 py-2.5">วันที่</th>
                <th className="font-medium px-4 py-2.5 text-right">ยอดรวม</th>
                <th className="font-medium px-4 py-2.5">สถานะ</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {shown.map((d) => {
                const Icon = TYPE_ICON[d.type];
                return (
                  <tr key={d.id} className="border-t border-border hover:bg-muted/40 cursor-pointer grid grid-cols-[1fr_auto] md:table-row px-4 py-3 md:p-0" onClick={() => router.push(`/documents/${d.id}`)}>
                    <td className="md:px-4 md:py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary shrink-0">
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium tabular-nums">{d.no || "ไม่มีเลขที่"}</div>
                          <div className="text-xs text-muted-foreground">{TYPES[d.type].th}</div>
                        </div>
                      </div>
                    </td>
                    <td className="md:px-4 md:py-3 col-span-2 md:col-span-1 order-3 md:order-none mt-1 md:mt-0 pl-[42px] md:pl-4">
                      <div className="truncate max-w-72">{d.customerName || <span className="text-muted-foreground">ยังไม่ระบุลูกค้า</span>}</div>
                      <div className="text-xs text-muted-foreground truncate max-w-72">{d.job}</div>
                    </td>
                    <td className="hidden md:table-cell px-4 py-3 text-muted-foreground tabular-nums">{thDate(d.date)}</td>
                    <td className="md:px-4 md:py-3 text-right font-medium tabular-nums whitespace-nowrap">{fmt(d.total)}</td>
                    <td className="hidden md:table-cell px-4 py-3">
                      <Badge tone={STATUS[d.status].tone}>{STATUS[d.status].th}</Badge>
                    </td>
                    <td className="hidden md:table-cell px-2" onClick={(e) => e.stopPropagation()}>
                      <Menu>
                        <MenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label="ตัวเลือก">
                            <MoreHorizontal />
                          </Button>
                        </MenuTrigger>
                        <MenuContent>
                          <MenuItem onSelect={() => router.push(`/documents/${d.id}`)}>
                            <FileText /> เปิด
                          </MenuItem>
                          <MenuItem onSelect={() => duplicate(d)}>
                            <Copy /> ทำสำเนา
                          </MenuItem>
                          <MenuSeparator />
                          <MenuItem danger onSelect={() => setDel(d)}>
                            <Trash2 /> ลบ
                          </MenuItem>
                        </MenuContent>
                      </Menu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      <Dialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent
          title="ลบเอกสารนี้?"
          desc={del ? `${TYPES[del.type].th} ${del.no} · ${del.customerName || "ไม่ระบุลูกค้า"} — ลบแล้วกู้คืนไม่ได้` : ""}
          footer={
            <>
              <Button variant="outline" onClick={() => setDel(null)}>
                ยกเลิก
              </Button>
              <Button variant="destructive" onClick={remove}>
                ลบเอกสาร
              </Button>
            </>
          }
        />
      </Dialog>
    </>
  );
}
