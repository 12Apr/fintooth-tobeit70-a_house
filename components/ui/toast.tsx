"use client";
import * as React from "react";
import { CheckCircle2, AlertTriangle, Info } from "lucide-react";
type Kind = "ok" | "error" | "info";
const Ctx = React.createContext<(m: string, k?: Kind) => void>(() => {});
export const useToast = () => React.useContext(Ctx);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<{ id: number; m: string; k: Kind }[]>([]);
  const push = React.useCallback((m: string, k: Kind = "ok") => {
    const id = Date.now() + Math.random(); setItems((s) => [...s, { id, m, k }]);
    setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), k === "error" ? 6000 : 3500);
  }, []);
  return (
    <Ctx.Provider value={push}>{children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3">
        {items.map((i) => (
          <div key={i.id} className="pointer-events-auto flex max-w-md items-start gap-2.5 rounded-2xl bg-ink px-4 py-3 text-sm text-white shadow-lift">
            {i.k === "ok" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /> : i.k === "error" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary-300" />}
            <span>{i.m}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
