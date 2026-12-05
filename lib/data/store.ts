import type { Business, Customer, Doc, DocSummary, DocType, Item } from "../types";

/**
 * Everything the app reads or writes goes through this interface.
 * CloudStore talks to Supabase; LocalStore keeps data in this browser (demo mode).
 */
export interface Store {
  mode: "cloud" | "demo";
  init(): Promise<{ email: string; business: Business }>;
  saveBusiness(b: Business): Promise<void>;

  listDocs(): Promise<DocSummary[]>;
  getDoc(id: string): Promise<Doc | null>;
  saveDoc(d: Doc): Promise<void>;
  deleteDoc(id: string): Promise<void>;
  nextNo(type: DocType, date: string): Promise<string>;

  listCustomers(): Promise<Customer[]>;
  /** Insert, or update the customer with the same id or (when no id) the same name. */
  upsertCustomer(c: Omit<Customer, "id"> & { id?: string }): Promise<Customer>;
  deleteCustomer(id: string): Promise<void>;

  listItems(): Promise<Item[]>;
  upsertItem(i: Omit<Item, "id"> & { id?: string }): Promise<Item>;
  deleteItem(id: string): Promise<void>;

  signOut(): Promise<void>;
}

export class StoreError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

/** Turn Supabase / Postgres errors into something a Thai user can act on. */
export function thaiError(e: unknown): string {
  const m = (e as { message?: string; code?: string })?.message || String(e);
  const code = (e as { code?: string })?.code;
  if (code === "23505" || /duplicate key/i.test(m)) return "เลขที่เอกสารนี้ถูกใช้แล้ว ลองกด “ออกเลขใหม่”";
  if (/Failed to fetch|NetworkError|network/i.test(m)) return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง";
  if (/JWT|not authenticated|session/i.test(m)) return "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่";
  if (/row-level security|not a member/i.test(m)) return "ไม่มีสิทธิ์เข้าถึงข้อมูลนี้";
  return m;
}
