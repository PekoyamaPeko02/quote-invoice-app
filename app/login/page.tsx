"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { cloudConfigured, supabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Mode = "in" | "up" | "forgot";

function thErr(m: string) {
  if (/Invalid login/i.test(m)) return "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
  if (/not confirmed/i.test(m)) return "ยังไม่ได้ยืนยันอีเมล กดลิงก์ในอีเมลที่ส่งไปก่อน";
  if (/already registered/i.test(m)) return "อีเมลนี้สมัครแล้ว ลองเข้าสู่ระบบ";
  if (/rate limit/i.test(m)) return "ส่งคำขอบ่อยเกินไป รอสักครู่แล้วลองใหม่";
  if (/Signups not allowed/i.test(m)) return "ระบบปิดรับสมัครสมาชิกใหม่";
  if (/Password should/i.test(m)) return "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร";
  return m;
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);

  if (!cloudConfigured())
    return (
      <Shell>
        <h1 className="font-display text-2xl font-semibold">โหมดทดลอง</h1>
        <p className="text-sm text-muted-foreground mt-2">ยังไม่ได้ตั้งค่า Supabase จึงไม่มีระบบล็อกอิน ข้อมูลจะเก็บในเบราว์เซอร์นี้เท่านั้น</p>
        <Button className="w-full mt-5" onClick={() => router.push("/documents")}>
          เข้าใช้งานแบบทดลอง
        </Button>
      </Shell>
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr("กรอกอีเมลให้ถูกต้อง");
    if (mode !== "forgot" && pw.length < 6) return setErr("รหัสผ่านอย่างน้อย 6 ตัวอักษร");
    setBusy(true);
    const sb = supabase();
    const origin = window.location.origin;
    try {
      if (mode === "in") {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) throw error;
        router.replace("/documents");
        router.refresh();
        return;
      }
      if (mode === "up") {
        const { data, error } = await sb.auth.signUp({ email: email.trim(), password: pw, options: { emailRedirectTo: `${origin}/auth/callback` } });
        if (error) throw error;
        if (data.session) {
          router.replace("/documents");
          router.refresh();
          return;
        }
        setSent(`ส่งอีเมลยืนยันไปที่ ${email.trim()} แล้ว กดลิงก์ในอีเมลเพื่อเริ่มใช้งาน`);
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${origin}/auth/callback?next=/reset-password` });
        if (error) throw error;
        setSent(`ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่ ${email.trim()} แล้ว`);
      }
    } catch (x) {
      setErr(thErr((x as Error).message || "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้"));
    }
    setBusy(false);
  };

  return (
    <Shell>
      {sent ? (
        <div className="text-center py-4">
          <MailCheck className="mx-auto size-10 text-primary" />
          <p className="mt-3 text-sm">{sent}</p>
          <Button variant="link" className="mt-3" onClick={() => (setSent(""), setMode("in"))}>
            กลับไปหน้าเข้าสู่ระบบ
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <h1 className="font-display text-2xl font-semibold">{mode === "in" ? "เข้าสู่ระบบ" : mode === "up" ? "สร้างบัญชี" : "ลืมรหัสผ่าน"}</h1>
          <p className="text-sm text-muted-foreground mt-1 mb-5">{mode === "forgot" ? "เราจะส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลของคุณ" : "ระบบออกใบเสนอราคา ใบวางบิล และใบเสร็จรับเงิน"}</p>
          {mode !== "forgot" ? (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted mb-5">
              {(["in", "up"] as const).map((m) => (
                <button type="button" key={m} onClick={() => (setMode(m), setErr(""))} className={cn("h-9 rounded-md text-sm cursor-pointer", mode === m ? "bg-card shadow-sm font-medium" : "text-muted-foreground")}>
                  {m === "in" ? "เข้าสู่ระบบ" : "สมัครใช้งาน"}
                </button>
              ))}
            </div>
          ) : null}
          <div className="grid gap-3">
            <Field label="อีเมล">
              <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            </Field>
            {mode !== "forgot" ? (
              <Field label="รหัสผ่าน" hint={mode === "up" ? "อย่างน้อย 6 ตัวอักษร" : undefined}>
                <Input type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} />
              </Field>
            ) : null}
          </div>
          {err ? (
            <p className="text-sm text-danger mt-3" role="alert">
              {err}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full mt-5" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : null}
            {mode === "in" ? "เข้าสู่ระบบ" : mode === "up" ? "สร้างบัญชี" : "ส่งลิงก์"}
          </Button>
          <div className="text-center mt-4">
            {mode === "in" ? (
              <Button variant="link" size="sm" onClick={() => (setMode("forgot"), setErr(""))}>
                ลืมรหัสผ่าน?
              </Button>
            ) : mode === "forgot" ? (
              <Button variant="link" size="sm" onClick={() => (setMode("in"), setErr(""))}>
                กลับไปหน้าเข้าสู่ระบบ
              </Button>
            ) : null}
          </div>
        </form>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-primary text-primary-foreground p-12 relative overflow-hidden">
        <div className="flex items-center gap-2.5 font-display text-lg font-semibold">
          <span className="grid size-9 place-items-center rounded-lg bg-white/20">อ</span> ออกเอกสาร
        </div>
        <div className="relative z-10">
          <h2 className="font-display text-4xl font-semibold leading-tight">
            ใบเสนอราคา วางบิล
            <br />
            ใบเสร็จ ในที่เดียว
          </h2>
          <p className="mt-4 text-primary-foreground/80 max-w-sm">กรอกครั้งเดียว ระบบจำลูกค้าและรายการให้ ออกเอกสารต่อเนื่องจากใบเสนอราคาได้ในคลิกเดียว</p>
        </div>
        <div className="absolute -right-24 -bottom-24 size-96 rounded-full bg-white/10" />
        <div className="absolute right-24 top-24 size-40 rounded-full bg-white/10" />
        <Link href="/" className="text-sm text-primary-foreground/70 relative z-10">
          © ออกเอกสาร
        </Link>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  );
}
