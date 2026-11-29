"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cancelAppointment } from "@/actions/consult";
export function CancelButton({ id }: { id: string }) {
  const [p, start] = React.useTransition(); const toast = useToast(); const router = useRouter();
  return <Button variant="ghost" size="sm" disabled={p} className="text-danger hover:bg-rose-50" onClick={() => { if (!confirm("ยืนยันยกเลิกนัดนี้?")) return;
    start(async () => { const r = await cancelAppointment(id); if (r.ok) { toast("ยกเลิกนัดแล้ว"); router.refresh(); } else toast(r.error, "error"); }); }}>ยกเลิก</Button>;
}
