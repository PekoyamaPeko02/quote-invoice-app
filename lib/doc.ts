import type { Business, Doc, DocStatus, DocType, Group, Item } from "./types";

export const TYPES: Record<DocType, { th: string; en: string; pre: string }> = {
  quote: { th: "ใบเสนอราคา", en: "Quote", pre: "QT" },
  invoice: { th: "ใบวางบิล", en: "Invoice", pre: "IV" },
  receipt: { th: "ใบเสร็จรับเงิน", en: "Receipt", pre: "RC" },
};

export const STATUS: Record<DocStatus, { th: string; tone: "muted" | "info" | "ok" | "bad" }> = {
  draft: { th: "ฉบับร่าง", tone: "muted" },
  sent: { th: "ส่งแล้ว", tone: "info" },
  paid: { th: "ชำระแล้ว", tone: "ok" },
  void: { th: "ยกเลิก", tone: "bad" },
};

export const COLORS = ["#b87a56", "#9c5b3f", "#b5443a", "#7a3e6b", "#2f4a7a", "#1f7a72", "#4e7d3a", "#b08a2e", "#3d3a38"];
export const FONTS = ["Prompt", "Sarabun", "Kanit", "IBM Plex Sans Thai"];
export const BANKS = ["ธนาคารกรุงไทย", "ธนาคารกสิกรไทย", "ธนาคารไทยพาณิชย์", "ธนาคารกรุงเทพ", "ธนาคารกรุงศรีอยุธยา", "ธนาคารทหารไทยธนชาต", "ธนาคารออมสิน", "พร้อมเพย์"];
export const PAY_METHODS = ["โอนเงิน", "เงินสด", "พร้อมเพย์", "เช็ค", "บัตรเครดิต"];
export const QTY_HEADS = ["ระยะเวลาทำ (manday)", "จำนวน", "จำนวน (ชิ้น)", "จำนวน (ชั่วโมง)"];

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const has = (v: unknown) => String(v ?? "").trim() !== "";
export const num = (v: unknown) => {
  const n = parseFloat(String(v ?? "").replace(/[, ]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

export const emptyParty = () => ({ name: "", addr: "", phone: "", email: "", taxId: "" });

export const defaultBusiness = (): Business => ({
  issuer: emptyParty(),
  pay: { label: "ช่องทางการชำระเงิน", bank: "", accName: "", accNo: "" },
  color: "#b87a56",
  font: "Prompt",
  dateFmt: "short",
  qtyHead: "ระยะเวลาทำ (manday)",
  closing: "ขอแสดงความนับถือ",
  prefixes: { quote: "QT", invoice: "IV", receipt: "RC" },
});

export const blankGroup = (): Group => ({ id: uid(), on: true, title: "", bullets: [], qty: "", price: "", rows: [] });

export function blankDoc(type: DocType, b: Business): Doc {
  const now = new Date().toISOString();
  return {
    id: uid(),
    type,
    style: "number",
    status: "draft",
    no: "",
    date: today(),
    due: "",
    paidDate: type === "receipt" ? today() : "",
    payMethod: "โอนเงิน",
    ref: "",
    job: "",
    issuer: { ...b.issuer },
    customer: emptyParty(),
    customerId: null,
    qtyHead: b.qtyHead,
    groups: [blankGroup()],
    discount: { label: "", mode: "amt", value: "" },
    note: "",
    closing: b.closing,
    signDate: "",
    pay: { ...b.pay },
    color: b.color,
    font: b.font,
    dateFmt: b.dateFmt,
    createdAt: now,
    updatedAt: now,
  };
}

/** Fill in fields an older or partial document may lack. */
export function normalizeDoc(d: Partial<Doc> & { id: string }, b: Business): Doc {
  const base = blankDoc((d.type as DocType) || "quote", b);
  const out = { ...base, ...d } as Doc;
  out.issuer = { ...emptyParty(), ...(d.issuer || {}) };
  out.customer = { ...emptyParty(), ...(d.customer || {}) };
  out.pay = { ...base.pay, ...(d.pay || {}) };
  out.discount = { ...base.discount, ...(d.discount || {}) };
  out.groups = (d.groups || []).map((g) => groupFrom(g as Partial<Group>));
  if (!out.groups.length) out.groups = [blankGroup()];
  out.status = (d.status as DocStatus) || "draft";
  return out;
}

export function groupFrom(g: Partial<Group> & { bullets?: unknown }): Group {
  const bullets = Array.isArray(g.bullets) ? g.bullets.map(String) : g.bullets ? String(g.bullets).split("\n") : [];
  return {
    id: g.id || uid(),
    on: g.on !== false,
    title: g.title || "",
    bullets,
    qty: String(g.qty ?? ""),
    price: String(g.price ?? ""),
    rows: (g.rows || []).map((r) => ({ label: r.label || "", qty: String(r.qty ?? ""), price: String(r.price ?? "") })),
  };
}

export const groupFromItem = (it: Item): Group =>
  groupFrom({ title: it.title, bullets: [...it.bullets], qty: it.qty, price: it.price, rows: it.rows.map((r) => ({ ...r })) });

export const isEmptyGroup = (g: Group) => !has(g.title) && !g.bullets.some(has) && !g.rows.length && !has(g.price);

/* ---------- money ---------- */
export function fmt(n: number) {
  const r = Math.round(n * 100) / 100;
  const i = Number.isInteger(r);
  return r.toLocaleString("en-US", { minimumFractionDigits: i ? 0 : 2, maximumFractionDigits: 2 }) + (i ? ".-" : "");
}
export const fq = (v: string) => (has(v) ? num(v).toLocaleString("en-US", { maximumFractionDigits: 2 }) : "");
export const lineNet = (q: string, p: string): number | null => (!has(p) ? null : has(q) ? num(q) * num(p) : num(p));
export function groupSum(g: Pick<Group, "qty" | "price" | "rows">) {
  let s = lineNet(g.qty, g.price) || 0;
  for (const r of g.rows) s += lineNet(r.qty, r.price) || 0;
  return s;
}
export function calc(d: Pick<Doc, "groups" | "discount">) {
  const sub = d.groups.filter((g) => g.on).reduce((a, g) => a + groupSum(g), 0);
  const dv = num(d.discount.value);
  const disc = Math.max(0, d.discount.mode === "pct" ? (sub * dv) / 100 : dv);
  return { sub, disc, total: sub - disc };
}

const TD = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const TP = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];
function readInt(s: string): string {
  s = s.replace(/^0+/, "");
  if (!s) return "";
  if (s.length > 6) return readInt(s.slice(0, -6)) + "ล้าน" + readInt(s.slice(-6));
  let o = "";
  const L = s.length;
  for (let i = 0; i < L; i++) {
    const d = +s[i];
    const p = L - 1 - i;
    if (!d) continue;
    if (p === 0 && d === 1 && L > 1) o += "เอ็ด";
    else if (p === 1 && d === 2) o += "ยี่สิบ";
    else if (p === 1 && d === 1) o += "สิบ";
    else o += TD[d] + TP[p];
  }
  return o;
}
export function bahtText(n: number) {
  n = Math.round(n * 100) / 100;
  const neg = n < 0;
  n = Math.abs(n);
  const b = Math.floor(n);
  const st = Math.round((n - b) * 100);
  let t = b ? readInt(String(b)) : st ? "" : "ศูนย์";
  t = t ? t + "บาท" : "";
  t += st ? readInt(String(st)) + "สตางค์" : "ถ้วน";
  return (neg ? "ลบ" : "") + t;
}

const MTH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
export function thDate(s: string, f: "short" | "long" = "short") {
  if (!s) return "";
  const [y, m, d] = s.split("-").map(Number);
  if (!y) return s;
  return f === "long"
    ? `${d} ${MTH[m - 1]} ${y + 543}`
    : `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${String(y + 543).slice(-2)}`;
}

export const buddhistYear = (date: string) => (Number(String(date || today()).slice(0, 4)) || new Date().getFullYear()) + 543;

export function fileName(d: Doc) {
  return (
    `${TYPES[d.type].th} ${d.no || d.customer.name || ""} ${thDate(d.date).replace(/\//g, "-")}`
      .replace(/[^\p{L}\p{M}\p{N} ._-]/gu, "")
      .replace(/\s+/g, " ")
      .trim() + ".pdf"
  );
}

/* ---------- colour helpers (hex only: html2canvas cannot parse color-mix) ---------- */
export function mix(hex: string, w: number) {
  const h = hex.replace("#", "");
  const c = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16));
  return "#" + c.map((v) => Math.round(v + (255 - v) * w).toString(16).padStart(2, "0")).join("");
}
export function inkOn(hex: string) {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.62 ? "#2b2521" : "#ffffff";
}
