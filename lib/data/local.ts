import { buddhistYear, calc, defaultBusiness, normalizeDoc, uid } from "../doc";
import type { Business, Customer, Doc, DocType, Item } from "../types";
import type { Store } from "./store";

const KEY = "qia.demo.v1";

interface Data {
  business: Business;
  docs: Record<string, Doc>;
  customers: Customer[];
  items: Item[];
}

/** Example data shown the first time demo mode opens (taken from the user's own quote template). */
function seed(): Data {
  const b = defaultBusiness();
  b.issuer = {
    name: "นางสาวญาณิศา เทพยศ",
    addr: "367 ม.3 ต.ทุ่งโพธิ์ อ.จุฬาภรณ์ จ.นครศรีธรรมราช 80130",
    phone: "098-0521774",
    email: "yanisatepyod@gmail.com",
    taxId: "",
  };
  b.pay = { label: "ช่องทางการชำระเงิน", bank: "ธนาคารกรุงไทย", accName: "ญาณิศา เทพยศ", accNo: "386-3-02780-9" };
  return {
    business: b,
    docs: {},
    customers: [
      {
        id: uid(),
        name: "ขวัญพนม ชูจันทร์",
        addr: "เคมีพี่เต้ 1/45 หมู่บ้านเมืองทอง ซอย1 แยก 2 ตำบล คลัง\nอำเภอเมืองนครศรีธรรมราช นครศรีธรรมราช 80000",
        phone: "",
        email: "",
        taxId: "",
        note: "",
        lastJob: "เว็บไซต์เคมีพี่เต้",
      },
    ],
    items: [
      {
        id: uid(),
        title: "ค่าบริการพัฒนาซอฟต์แวร์ส่วนฟังก์ชันเพิ่มเติมจากระบบหลัก",
        bullets: [],
        qty: "",
        price: "",
        rows: [{ label: "ฟังก์ชันการเพิ่มผู้ใช้งานเข้าสู่คอร์สเรียนผ่านระบบจัดการหลังบ้าน (หน้า Admin)", qty: "2", price: "1500" }],
      },
      { id: uid(), title: "ค่าทดสอบระบบ", bullets: [], qty: "1", price: "500", rows: [] },
    ],
  };
}

export class LocalStore implements Store {
  mode = "demo" as const;
  private d: Data = seed();

  private load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.d = { ...seed(), ...JSON.parse(raw) };
    } catch {
      /* private mode or corrupt data: keep the seed */
    }
  }
  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.d));
    } catch {
      /* storage full or unavailable */
    }
  }

  async init() {
    this.load();
    return { email: "", business: this.d.business };
  }
  async saveBusiness(b: Business) {
    this.d.business = b;
    this.save();
  }

  async listDocs() {
    return Object.values(this.d.docs)
      .map((x) => ({ id: x.id, type: x.type, status: x.status, no: x.no, date: x.date, customerName: x.customer.name, job: x.job, total: calc(x).total, updatedAt: x.updatedAt }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  async getDoc(id: string) {
    const x = this.d.docs[id];
    return x ? normalizeDoc(x, this.d.business) : null;
  }
  async saveDoc(doc: Doc) {
    const dup = Object.values(this.d.docs).find((x) => x.id !== doc.id && x.type === doc.type && x.no && x.no === doc.no.trim());
    if (dup) throw Object.assign(new Error("duplicate key"), { code: "23505" });
    this.d.docs[doc.id] = { ...doc, updatedAt: new Date().toISOString() };
    this.save();
  }
  async deleteDoc(id: string) {
    delete this.d.docs[id];
    this.save();
  }
  async nextNo(type: DocType, date: string) {
    const pre = (this.d.business.prefixes[type] || type.toUpperCase()) + buddhistYear(date) + "-";
    let m = 0;
    for (const x of Object.values(this.d.docs)) if (x.no.startsWith(pre)) m = Math.max(m, parseInt(x.no.slice(pre.length)) || 0);
    return pre + String(m + 1).padStart(3, "0");
  }

  async listCustomers() {
    return [...this.d.customers];
  }
  async upsertCustomer(c: Omit<Customer, "id"> & { id?: string }) {
    const i = this.d.customers.findIndex((x) => (c.id ? x.id === c.id : x.name.trim() === c.name.trim()));
    const v: Customer = { ...c, name: c.name.trim(), id: i >= 0 ? this.d.customers[i].id : uid(), updatedAt: new Date().toISOString() };
    if (i >= 0) this.d.customers.splice(i, 1);
    this.d.customers.unshift(v);
    this.save();
    return v;
  }
  async deleteCustomer(id: string) {
    this.d.customers = this.d.customers.filter((x) => x.id !== id);
    this.save();
  }

  async listItems() {
    return [...this.d.items];
  }
  async upsertItem(it: Omit<Item, "id"> & { id?: string }) {
    const i = this.d.items.findIndex((x) => (it.id ? x.id === it.id : x.title.trim() === it.title.trim()));
    const v: Item = { ...it, title: it.title.trim(), id: i >= 0 ? this.d.items[i].id : uid(), updatedAt: new Date().toISOString() };
    if (i >= 0) this.d.items.splice(i, 1);
    this.d.items.unshift(v);
    this.save();
    return v;
  }
  async deleteItem(id: string) {
    this.d.items = this.d.items.filter((x) => x.id !== id);
    this.save();
  }

  async signOut() {}
}
