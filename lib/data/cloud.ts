import { supabase } from "../supabase/client";
import { buddhistYear, calc, defaultBusiness, groupFrom, normalizeDoc } from "../doc";
import type { Business, Customer, Doc, DocSummary, DocType, Item } from "../types";
import { StoreError, type Store } from "./store";

type Row = Record<string, unknown>;

const toCustomer = (r: Row): Customer => ({
  id: r.id as string,
  name: (r.name as string) || "",
  addr: (r.addr as string) || "",
  phone: (r.phone as string) || "",
  email: (r.email as string) || "",
  taxId: (r.tax_id as string) || "",
  note: (r.note as string) || "",
  lastJob: (r.last_job as string) || "",
  updatedAt: r.updated_at as string,
});

const toItem = (r: Row): Item => {
  const d = (r.data as Partial<Item>) || {};
  const g = groupFrom({ ...d, title: r.title as string });
  return { id: r.id as string, title: g.title, bullets: g.bullets, qty: g.qty, price: g.price, rows: g.rows, updatedAt: r.updated_at as string };
};

function check<T>(res: { data: T; error: unknown }): T {
  if (res.error) {
    const e = res.error as { message?: string; code?: string };
    throw new StoreError(e.message || "error", e.code);
  }
  return res.data;
}

export class CloudStore implements Store {
  mode = "cloud" as const;
  private orgId = "";
  private business: Business = defaultBusiness();
  private sb = supabase();

  async init() {
    const { data: u } = await this.sb.auth.getUser();
    if (!u.user) throw new StoreError("not authenticated");
    const m = check(await this.sb.from("members").select("org_id, organizations(id, settings)").eq("user_id", u.user.id).limit(1)) as Row[];
    if (!m.length) throw new StoreError("ยังไม่ได้รันไฟล์ฐานข้อมูล (supabase/migrations/0001_init.sql) หรือบัญชีนี้ยังไม่มีบริษัท");
    this.orgId = m[0].org_id as string;
    const org = m[0].organizations as Row | null;
    const s = (org?.settings as Partial<Business>) || {};
    const base = defaultBusiness();
    this.business = {
      ...base,
      ...s,
      issuer: { ...base.issuer, ...(s.issuer || {}) },
      pay: { ...base.pay, ...(s.pay || {}) },
      prefixes: { ...base.prefixes, ...(s.prefixes || {}) },
    };
    return { email: u.user.email || "", business: this.business };
  }

  async saveBusiness(b: Business) {
    this.business = b;
    check(await this.sb.from("organizations").update({ settings: b, name: b.issuer.name || undefined }).eq("id", this.orgId));
  }

  async listDocs(): Promise<DocSummary[]> {
    const rows = check(
      await this.sb.from("documents").select("id,type,status,no,doc_date,customer_name,job,total,updated_at").eq("org_id", this.orgId).order("updated_at", { ascending: false }).limit(1000),
    ) as Row[];
    return rows.map((r) => ({
      id: r.id as string,
      type: r.type as DocType,
      status: r.status as DocSummary["status"],
      no: (r.no as string) || "",
      date: (r.doc_date as string) || "",
      customerName: (r.customer_name as string) || "",
      job: (r.job as string) || "",
      total: Number(r.total) || 0,
      updatedAt: r.updated_at as string,
    }));
  }

  async getDoc(id: string) {
    const rows = check(await this.sb.from("documents").select("id,content,status,no").eq("id", id).limit(1)) as Row[];
    if (!rows.length) return null;
    const c = rows[0].content as Partial<Doc>;
    return normalizeDoc({ ...c, id, status: rows[0].status as Doc["status"], no: (rows[0].no as string) ?? c.no }, this.business);
  }

  async saveDoc(d: Doc) {
    check(
      await this.sb.from("documents").upsert({
        id: d.id,
        org_id: this.orgId,
        type: d.type,
        status: d.status,
        no: d.no.trim(),
        doc_date: d.date || null,
        customer_id: d.customerId,
        customer_name: d.customer.name.trim(),
        job: d.job.trim(),
        total: Math.round(calc(d).total * 100) / 100,
        content: d,
      }),
    );
  }

  async deleteDoc(id: string) {
    check(await this.sb.from("documents").delete().eq("id", id));
  }

  async nextNo(type: DocType, date: string) {
    const r = check(await this.sb.rpc("next_doc_no", { p_org: this.orgId, p_type: type, p_year: buddhistYear(date) }));
    return String(r);
  }

  async listCustomers() {
    const rows = check(await this.sb.from("customers").select("*").eq("org_id", this.orgId).order("updated_at", { ascending: false }).limit(2000)) as Row[];
    return rows.map(toCustomer);
  }

  async upsertCustomer(c: Omit<Customer, "id"> & { id?: string }) {
    const body = { org_id: this.orgId, name: c.name.trim(), addr: c.addr, phone: c.phone, email: c.email, tax_id: c.taxId, note: c.note, last_job: c.lastJob };
    let id = c.id;
    if (!id) {
      const found = check(await this.sb.from("customers").select("id").eq("org_id", this.orgId).eq("name", body.name).limit(1)) as Row[];
      id = (found[0]?.id as string) || undefined;
    }
    const rows = id
      ? (check(await this.sb.from("customers").update(body).eq("id", id).select("*")) as Row[])
      : (check(await this.sb.from("customers").insert(body).select("*")) as Row[]);
    return toCustomer(rows[0]);
  }

  async deleteCustomer(id: string) {
    check(await this.sb.from("customers").delete().eq("id", id));
  }

  async listItems() {
    const rows = check(await this.sb.from("items").select("*").eq("org_id", this.orgId).order("updated_at", { ascending: false }).limit(2000)) as Row[];
    return rows.map(toItem);
  }

  async upsertItem(i: Omit<Item, "id"> & { id?: string }) {
    const body = { org_id: this.orgId, title: i.title.trim(), data: { bullets: i.bullets, qty: i.qty, price: i.price, rows: i.rows } };
    let id = i.id;
    if (!id) {
      const found = check(await this.sb.from("items").select("id").eq("org_id", this.orgId).eq("title", body.title).limit(1)) as Row[];
      id = (found[0]?.id as string) || undefined;
    }
    const rows = id
      ? (check(await this.sb.from("items").update(body).eq("id", id).select("*")) as Row[])
      : (check(await this.sb.from("items").insert(body).select("*")) as Row[]);
    return toItem(rows[0]);
  }

  async deleteItem(id: string) {
    check(await this.sb.from("items").delete().eq("id", id));
  }

  async signOut() {
    await this.sb.auth.signOut();
  }
}
