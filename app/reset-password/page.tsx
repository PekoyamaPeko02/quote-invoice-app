"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 6) return setErr("รหัสผ่านอย่างน้อย 6 ตัวอักษร");
    if (pw !== pw2) return setErr("รหัสผ่านสองช่องไม่ตรงกัน");
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr(error.message);
    router.replace("/documents");
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h1 className="font-display text-2xl font-semibold">ตั้งรหัสผ่านใหม่</h1>
        <div className="grid gap-3 mt-5">
          <Field label="รหัสผ่านใหม่">
            <Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
          </Field>
          <Field label="ยืนยันรหัสผ่าน">
            <Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </Field>
        </div>
        {err ? <p className="text-sm text-danger mt-3">{err}</p> : null}
        <Button type="submit" className="w-full mt-5" size="lg" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null} บันทึกรหัสผ่าน
        </Button>
      </form>
    </div>
  );
}
