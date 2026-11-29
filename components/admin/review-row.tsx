"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/bits";
import { useToast } from "@/components/ui/toast";
import { reviewDoctor } from "@/actions/admin";
export function ReviewRow({ d }: { d: { id: string; name: string; email: string; license: string; specialty: string | null; years: number | null; education: string | null; status: string } }) {
  const toast = useToast(); const [p, start] = React.useTransition(); const [reason, setReason] = React.useState("");
  const go = (decision: "approve" | "reject" | "revoke") => start(async () => { const r = await reviewDoctor({ id: d.id, decision, reason }); toast(r.ok ? "บันทึกแล้ว" : r.error, r.ok ? "ok" : "error"); });
  return (
    <Card className="space-y-3 p-4"><div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold">{d.name}</p><p className="text-sm text-ink-soft">{d.email}</p></div><p className="rounded-lg bg-primary-50 px-3 py-1.5 font-mono text-sm">ใบประกอบ: {d.license}</p></div>
      <p className="text-sm text-ink-soft">{[d.specialty, d.years != null ? `${d.years} ปี` : null, d.education].filter(Boolean).join(" · ") || "—"}</p>
      <div className="flex flex-wrap items-center gap-2">
        {d.status !== "approved" && <Button disabled={p} onClick={() => go("approve")}>อนุมัติ</Button>}
        {d.status !== "rejected" && <><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เหตุผล (กรณีไม่ผ่าน/ถอนสิทธิ์)" className="min-w-48 flex-1" maxLength={300} />
          <Button variant="danger" disabled={p} onClick={() => go(d.status === "approved" ? "revoke" : "reject")}>{d.status === "approved" ? "ถอนสิทธิ์" : "ไม่ผ่าน"}</Button></>}
      </div></Card>
  );
}
