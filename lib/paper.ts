/**
 * The printed A4 sheet. Rendered as plain DOM (not React) because page breaks
 * are found by measuring real heights, and the same nodes are captured for PDF.
 * Styles live in app/paper.css.
 */
import { TYPES, bahtText, calc, fmt, fq, has, lineNet, mix, num, thDate } from "./doc";
import type { Doc } from "./types";

export const PAGE_W = 794;
export const PAGE_H = 1123;

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const petal = (c: string) =>
  `<svg viewBox="0 0 200 200"><path d="M100 18 Q128 72 182 100 Q128 128 100 182 Q72 128 18 100 Q72 72 100 18Z" fill="${c}" stroke="${c}" stroke-width="34" stroke-linejoin="round"/></svg>`;

function blocks(d: Doc) {
  const out: string[] = [];
  const ck = d.type === "quote" && d.style === "check";
  const { disc } = calc(d);
  let n = 0;
  for (const g of d.groups) {
    if (!g.on) continue;
    n++;
    const net = lineNet(g.qty, g.price);
    out.push(
      `<div class="b t"><div class="c1">${ck ? '<span class="chkbox"></span>' : n + "."}</div><div class="c2">${esc(g.title)}</div><div class="c3">${net != null ? fq(g.qty) : ""}</div><div class="c4">${net != null ? fmt(num(g.price)) : ""}</div><div class="c5">${net != null ? fmt(net) : ""}</div></div>`,
    );
    for (const t of g.bullets.map((s) => s.trim()).filter(Boolean))
      out.push(`<div class="b bu"><div></div><div class="c2"><span>${ck ? "•" : "-"}</span>${esc(t.replace(/^[-•]\s*/, ""))}</div><div></div><div></div><div></div></div>`);
    for (const r of g.rows) {
      const rn = lineNet(r.qty, r.price);
      out.push(
        `<div class="b rw2"><div></div><div class="c2">${ck ? "" : "<span>-</span>"}${esc(r.label)}</div><div class="c3">${rn != null ? fq(r.qty) : ""}</div><div class="c4">${rn != null ? fmt(num(r.price)) : ""}</div><div class="c5">${rn != null ? fmt(rn) : ""}</div></div>`,
      );
    }
  }
  if (disc > 0) {
    const lb = (d.discount.label || "ส่วนลด") + (d.discount.mode === "pct" ? ` (${fq(d.discount.value)}%)` : "");
    out.push(`<div class="b ds"><div></div><div class="c2">${esc(lb)}</div><div></div><div></div><div class="c5">−${fmt(disc)}</div></div>`);
  }
  if (has(d.note))
    out.push(`<div class="b nt"><div></div><div class="c2"><b>หมายเหตุ</b><div class="pre">${esc(d.note)}</div></div><div></div><div></div><div></div></div>`);
  return out;
}

function lastPart(d: Doc, total: number) {
  const rc = d.type === "receipt";
  const sd = thDate(d.signDate || d.date, d.dateFmt);
  return `<div class="tot"><div class="t1"><span>จำนวนเงินรวมทั้งสิ้น</span><b>${fmt(total)}</b></div>
  <div class="t2"><span>จำนวนเงินรวมทั้งสิ้น</span><div>${bahtText(total)}</div></div>
  <div class="t1 last"><span>${rc ? "จำนวนเงินที่ได้รับ" : "จำนวนเงินที่ต้องชำระ"}</span><b>${fmt(total)}</b></div></div>
  <div class="sg">${rc ? `<div class="stamp">ชำระเงินแล้ว<small>PAID ${thDate(d.paidDate, d.dateFmt)}</small></div>` : ""}<div class="who"><p>${esc(rc ? "ผู้รับเงิน" : d.closing)}</p><div class="dl"></div><div class="dl"></div><p class="dt">วันที่ <u>${sd}</u></p></div></div>
  <div class="ft"><span class="fl">${esc(d.pay.label)} :</span><div><p>${esc(d.pay.bank)}</p>${has(d.pay.accName) ? `<p>ชื่อบัญชี ${esc(d.pay.accName)}</p>` : ""}${has(d.pay.accNo) ? `<p>เลขบัญชี ${esc(d.pay.accNo)}</p>` : ""}</div></div>`;
}

function pageEl(d: Doc, last: boolean) {
  const T = TYPES[d.type];
  const ck = d.type === "quote" && d.style === "check";
  const f = d.dateFmt;
  const { total } = calc(d);
  const rbox: string[] = [];
  if (has(d.no)) rbox.push(`เลขที่: ${esc(d.no)}`);
  rbox.push(`วันที่: ${thDate(d.date, f)}`);
  if (d.type === "invoice" && d.due) rbox.push(`กำหนดชำระ: ${thDate(d.due, f)}`);
  if (d.type !== "quote" && has(d.ref)) rbox.push(`อ้างอิง: ${esc(d.ref)}`);
  if (d.type === "receipt") {
    rbox.push(`วันที่รับเงิน: ${thDate(d.paidDate, f)}`);
    if (has(d.payMethod)) rbox.push(`ชำระโดย: ${esc(d.payMethod)}`);
  }
  const el = document.createElement("div");
  el.className = "pg " + (ck ? "ck" : "nb");
  el.style.fontFamily = `"${d.font}", Prompt, sans-serif`;
  el.style.setProperty("--pc", d.color);
  el.style.setProperty("--pt", mix(d.color, 0.84));
  el.style.setProperty("--py", mix(d.color, 0.72));
  const soft = mix(d.color, 0.9);
  const iss = d.issuer;
  const cus = d.customer;
  el.innerHTML = `<div class="deco" style="right:-70px;top:-40px">${petal(soft)}</div>${last ? `<div class="deco" style="left:-80px;bottom:120px">${petal(soft)}</div>` : ""}
  <h1>${T.th} (${T.en})</h1>
  <div class="hb"><div class="l"><p>ผู้ออกใบ: ${esc(iss.name)}</p><p class="pre">ที่อยู่: ${esc(iss.addr)}</p>${has(iss.taxId) ? `<p>เลขประจำตัวผู้เสียภาษี: ${esc(iss.taxId)}</p>` : ""}</div><div class="r"><p>โทร: ${esc(iss.phone)}</p><p>อีเมล: ${esc(iss.email)}</p></div></div>
  <div class="hb hb2"><div class="l"><p>นามลูกค้า: ${esc(cus.name)}</p><p class="pre">ที่อยู่: ${esc(cus.addr)}</p>${has(cus.taxId) ? `<p>เลขประจำตัวผู้เสียภาษี: ${esc(cus.taxId)}</p>` : ""}</div><div class="r"><div>${rbox.map((x) => `<p>${x}</p>`).join("")}</div><div>ชื่องาน: ${esc(d.job)}</div></div></div>
  ${ck ? '<p class="lg">☐ = ติ๊กเลือกได้ &nbsp; • = รวมอยู่ในราคา Module แล้ว</p>' : ""}
  <div class="th"><div>${ck ? "เลือก" : "ลำดับ"}</div><div>รายการ</div><div>${esc(d.qtyHead)}</div><div>ราคา</div><div>ราคาสุทธิ</div></div>
  <div class="bd"><i class="cl" style="left:70px"></i><i class="cl" style="right:284px"></i><i class="cl" style="right:196px"></i><i class="cl" style="right:108px"></i><div class="rows"></div></div>
  ${last ? lastPart(d, total) : '<div class="bottom"></div>'}`;
  return el;
}

const rowsOf = (pg: HTMLElement) => pg.querySelector(".rows") as HTMLElement;
const over = (pg: HTMLElement) => rowsOf(pg).offsetHeight > (pg.querySelector(".bd") as HTMLElement).clientHeight - 2;

/** Lay the document out into A4 pages. Returns detached page elements at full size. */
export function buildPages(d: Doc): HTMLElement[] {
  const tmp = document.createElement("div");
  tmp.style.cssText = "position:absolute;left:-12000px;top:0;";
  document.body.append(tmp);
  const pages: HTMLElement[] = [];
  const mk = (last: boolean) => {
    const p = pageEl(d, last);
    tmp.append(p);
    pages.push(p);
    return p;
  };
  const swap = (i: number, last: boolean) => {
    const old = pages[i];
    const n = pageEl(d, last);
    rowsOf(n).append(...Array.from(rowsOf(old).childNodes));
    old.replaceWith(n);
    pages[i] = n;
    return n;
  };
  let cur = mk(false);
  for (const h of blocks(d)) {
    const r = rowsOf(cur);
    r.insertAdjacentHTML("beforeend", h);
    if (over(cur) && r.children.length > 1) {
      const x = r.lastElementChild!;
      cur = mk(false);
      rowsOf(cur).append(x);
    }
  }
  cur = swap(pages.length - 1, true);
  let guard = 0;
  // The totals don't fit under the items: carry the last block over to a fresh last page,
  // or, when only one (tall) block is left, give the totals a page of their own.
  while (over(cur) && guard++ < 60) {
    const n = rowsOf(cur).children.length;
    if (n === 0) break;
    const prev = swap(pages.length - 1, false);
    const nx = mk(true);
    if (n > 1) rowsOf(nx).prepend(rowsOf(prev).lastElementChild!);
    cur = nx;
  }
  pages.forEach((p) => p.remove());
  tmp.remove();
  return pages;
}
