export type DocType = "quote" | "invoice" | "receipt";
export type DocStyle = "number" | "check";
export type DocStatus = "draft" | "sent" | "paid" | "void";

export interface Party {
  name: string;
  addr: string;
  phone: string;
  email: string;
  taxId: string;
}

export interface Line {
  label: string;
  qty: string;
  price: string;
}

/** One item block on the document: a title, optional bullet details and optional extra priced lines. */
export interface Group {
  id: string;
  on: boolean;
  title: string;
  bullets: string[];
  qty: string;
  price: string;
  rows: Line[];
}

export interface PayInfo {
  label: string;
  bank: string;
  accName: string;
  accNo: string;
}

export interface Discount {
  label: string;
  mode: "amt" | "pct";
  value: string;
}

export interface Doc {
  id: string;
  type: DocType;
  style: DocStyle;
  status: DocStatus;
  no: string;
  date: string; // YYYY-MM-DD
  due: string;
  paidDate: string;
  payMethod: string;
  ref: string;
  job: string;
  issuer: Party;
  customer: Party;
  customerId: string | null;
  qtyHead: string;
  groups: Group[];
  discount: Discount;
  note: string;
  closing: string;
  signDate: string;
  pay: PayInfo;
  color: string;
  font: string;
  dateFmt: "short" | "long";
  createdAt: string;
  updatedAt: string;
}

export interface DocSummary {
  id: string;
  type: DocType;
  status: DocStatus;
  no: string;
  date: string;
  customerName: string;
  job: string;
  total: number;
  updatedAt: string;
}

/** The business that issues documents (one per organization). */
export interface Business {
  issuer: Party;
  pay: PayInfo;
  color: string;
  font: string;
  dateFmt: "short" | "long";
  qtyHead: string;
  closing: string;
  prefixes: Record<DocType, string>;
}

export interface Customer {
  id: string;
  name: string;
  addr: string;
  phone: string;
  email: string;
  taxId: string;
  note: string;
  lastJob: string;
  updatedAt?: string;
}

export interface Item {
  id: string;
  title: string;
  bullets: string[];
  qty: string;
  price: string;
  rows: Line[];
  updatedAt?: string;
}
