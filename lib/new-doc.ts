import { blankDoc, TYPES, today } from "./doc";
import type { Store } from "./data/store";
import type { Business, Doc, DocType } from "./types";

/** Create and store a new empty document with the next number. */
export async function createDoc(store: Store, business: Business, type: DocType) {
  const d = blankDoc(type, business);
  d.no = await store.nextNo(type, d.date);
  await store.saveDoc(d);
  return d;
}

/** Copy a document into a new one (same type = duplicate; other type = quote → invoice → receipt). */
export async function deriveDoc(store: Store, src: Doc, type: Doc["type"]) {
  const d: Doc = structuredClone(src);
  const now = new Date().toISOString();
  d.id = crypto.randomUUID();
  d.type = type;
  d.status = "draft";
  d.date = today();
  d.createdAt = now;
  d.updatedAt = now;
  if (type !== src.type) {
    d.ref = src.no;
    d.style = "number";
    d.groups = d.groups.filter((g) => g.on); // only what the customer chose
    if (type === "receipt") d.paidDate = today();
  }
  d.no = await store.nextNo(type, d.date);
  await store.saveDoc(d);
  return { doc: d, label: TYPES[type].th };
}
