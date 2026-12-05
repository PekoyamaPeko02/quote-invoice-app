import { cn } from "@/lib/utils";

const tones = {
  muted: "bg-muted text-muted-foreground",
  info: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200",
  ok: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
  bad: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200",
  brand: "bg-primary/10 text-primary ring-1 ring-inset ring-primary/20",
};

export function Badge({ tone = "muted", className, children }: { tone?: keyof typeof tones; className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone], className)}>{children}</span>;
}
