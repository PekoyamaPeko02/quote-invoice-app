"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FileText, LogOut, Package, Settings, Users, FlaskConical, Loader2, AlertTriangle } from "lucide-react";
import { useApp } from "./app-provider";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";

const NAV = [
  { href: "/documents", label: "เอกสาร", icon: FileText },
  { href: "/customers", label: "ลูกค้า", icon: Users },
  { href: "/items", label: "สินค้า / บริการ", icon: Package },
  { href: "/settings", label: "ตั้งค่าธุรกิจ", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { store, email, ready, error, business } = useApp();
  const fullBleed = /^\/documents\/[^/]+$/.test(path); // the editor uses the whole width

  const signOut = async () => {
    await store.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)] print:block print:min-h-0">
      <aside className="print:hidden border-b lg:border-b-0 lg:border-r border-border bg-card lg:sticky lg:top-0 lg:h-dvh flex lg:flex-col">
        <div className="flex items-center gap-2.5 px-4 lg:px-5 h-14 lg:h-16 shrink-0">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground font-display font-semibold">อ</span>
          <div className="leading-tight hidden sm:block">
            <div className="font-display font-semibold">ออกเอกสาร</div>
            <div className="text-[11px] text-muted-foreground truncate max-w-36">{business.issuer.name || "ใบเสนอราคา · วางบิล · ใบเสร็จ"}</div>
          </div>
        </div>
        <nav className="flex lg:flex-col gap-1 px-2 lg:px-3 lg:py-2 overflow-x-auto items-center lg:items-stretch flex-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const on = path === href || path.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 h-9 lg:h-10 text-sm whitespace-nowrap transition-colors",
                  on ? "bg-primary/10 text-primary font-medium" : "text-foreground/75 hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span className={cn(!on && "hidden sm:inline")}>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="hidden lg:block p-3 border-t border-border">
          {store.mode === "demo" ? (
            <div className="rounded-lg bg-amber-50 text-amber-800 ring-1 ring-amber-200 p-3 text-xs leading-relaxed">
              <div className="flex items-center gap-1.5 font-medium mb-1">
                <FlaskConical className="size-3.5" /> โหมดทดลอง
              </div>
              ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น ใส่ค่า Supabase ใน .env.local เพื่อใช้งานจริง
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 text-xs text-muted-foreground truncate" title={email}>
                {email}
              </div>
              <Button variant="ghost" size="icon-sm" onClick={signOut} title="ออกจากระบบ" aria-label="ออกจากระบบ">
                <LogOut />
              </Button>
            </div>
          )}
        </div>
        {store.mode === "cloud" ? (
          <Button variant="ghost" size="icon" className="lg:hidden m-2" onClick={signOut} aria-label="ออกจากระบบ">
            <LogOut />
          </Button>
        ) : null}
      </aside>
      <main className={cn("min-w-0", !fullBleed && "px-4 sm:px-6 lg:px-10 py-6 lg:py-8 max-w-6xl")}>
        {error ? (
          <div className="m-6 max-w-lg rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
            <div className="flex items-center gap-2 font-semibold mb-1">
              <AlertTriangle className="size-4" /> โหลดข้อมูลไม่สำเร็จ
            </div>
            <p className="text-sm">{error}</p>
          </div>
        ) : !ready ? (
          <div className="flex items-center gap-2 text-muted-foreground p-10">
            <Loader2 className="size-4 animate-spin" /> กำลังโหลด…
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
