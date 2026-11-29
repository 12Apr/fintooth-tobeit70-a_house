"use client";
import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
/** shadcn-style Dialog on the native <dialog> element (focus trap, ESC, a11y built in). */
export function Dialog({ open, onClose, title, children, className, wide }: { open: boolean; onClose: () => void; title?: React.ReactNode; children: React.ReactNode; className?: string; wide?: boolean }) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={cn("m-auto w-[calc(100%-1rem)] rounded-3xl bg-white p-0 shadow-2xl backdrop:bg-transparent", wide ? "max-w-3xl" : "max-w-lg", className)}>
      {open && (
        <div className="flex max-h-[92dvh] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <h2 className="text-lg font-semibold text-ink">{title}</h2>
            <button onClick={onClose} aria-label="ปิด" className="rounded-full p-2 text-ink-soft hover:bg-primary-50"><X className="h-5 w-5" /></button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}
