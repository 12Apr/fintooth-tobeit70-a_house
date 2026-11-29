"use client";
import * as React from "react";
import { Printer } from "lucide-react";
export function PrintButton({ auto }: { auto: boolean }) {
  React.useEffect(() => { if (!auto) return; const t = setTimeout(() => window.print(), 900); return () => clearTimeout(t); }, [auto]);
  return (
    <div className="print:hidden mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 rounded-xl bg-primary-50 px-4 py-3 text-sm">
      <span>ในหน้าต่างพิมพ์ เลือกปลายทางเป็น <b>บันทึกเป็น PDF</b></span>
      <button onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-600 px-4 font-medium text-white"><Printer className="h-4 w-4" />บันทึกเป็น PDF</button>
    </div>
  );
}