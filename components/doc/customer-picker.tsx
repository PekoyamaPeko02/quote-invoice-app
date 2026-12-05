"use client";
import { useMemo, useRef, useState } from "react";
import { Check, UserRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { Customer } from "@/lib/types";
import { cn } from "@/lib/utils";

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** Name field that suggests saved customers; picking one fills the rest of the customer block. */
export function CustomerPicker({ value, customers, onChange, onPick }: { value: string; customers: Customer[]; onChange: (v: string) => void; onPick: (c: Customer) => void }) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const blurT = useRef<ReturnType<typeof setTimeout>>(undefined);

  const matches = useMemo(() => {
    const q = norm(value);
    const list = q ? customers.filter((c) => norm(c.name).includes(q) || norm(c.phone).includes(q)) : customers;
    return list.slice(0, 8);
  }, [value, customers]);
  const exact = customers.find((c) => norm(c.name) === norm(value));

  const pick = (c: Customer) => {
    onPick(c);
    setOpen(false);
  };

  return (
    <div className="relative">
      <Input
        value={value}
        placeholder="พิมพ์ชื่อ หรือเลือกลูกค้าเดิม"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-label="นามลูกค้า"
        onFocus={() => setOpen(true)}
        onBlur={() => {
          blurT.current = setTimeout(() => setOpen(false), 150);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setHi(0);
        }}
        onKeyDown={(e) => {
          if (!open || !matches.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHi((h) => Math.min(h + 1, matches.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHi((h) => Math.max(h - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(matches[hi]);
          } else if (e.key === "Escape") setOpen(false);
        }}
      />
      {open && matches.length > 0 && !(exact && matches.length === 1) ? (
        <div className="absolute z-30 mt-1 w-full rounded-xl border border-border bg-card p-1 shadow-lg max-h-72 overflow-auto" onMouseDown={() => clearTimeout(blurT.current)}>
          <div className="px-2.5 py-1.5 text-xs text-muted-foreground">ลูกค้าที่เคยบันทึก</div>
          {matches.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onMouseEnter={() => setHi(i)}
              onClick={() => pick(c)}
              className={cn("flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left cursor-pointer", i === hi && "bg-muted")}
            >
              <UserRound className="size-4 mt-0.5 text-muted-foreground shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium truncate">{c.name}</span>
                <span className="block text-xs text-muted-foreground truncate">{c.addr.split("\n")[0] || c.phone || "ไม่มีที่อยู่"}</span>
              </span>
              {exact?.id === c.id ? <Check className="size-4 text-primary mt-0.5" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
