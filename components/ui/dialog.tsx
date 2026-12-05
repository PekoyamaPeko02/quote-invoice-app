"use client";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({ title, desc, className, children, footer }: { title: React.ReactNode; desc?: React.ReactNode; className?: string; children?: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/40" />
      <D.Content
        className={cn(
          "fixed left-1/2 top-[8vh] z-50 w-[min(640px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border border-border bg-card shadow-2xl max-h-[84vh] flex flex-col focus:outline-none",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div>
            <D.Title className="text-lg font-semibold">{title}</D.Title>
            {desc ? <D.Description className="text-sm text-muted-foreground mt-1">{desc}</D.Description> : <D.Description className="sr-only">{String(title)}</D.Description>}
          </div>
          <D.Close className="rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label="ปิด">
            <X className="size-4" />
          </D.Close>
        </div>
        <div className="px-5 pb-4 overflow-y-auto min-h-0">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-3">{footer}</div> : null}
      </D.Content>
    </D.Portal>
  );
}
