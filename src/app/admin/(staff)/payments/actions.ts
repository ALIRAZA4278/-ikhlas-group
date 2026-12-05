"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { friendly, requireStaff, type ActionResult } from "@/lib/admin";

export async function reviewPayment(paymentId: string, approve: boolean, reason?: string): Promise<ActionResult> {
  const parsed = z.object({ id: z.string().uuid(), reason: z.string().trim().max(500).optional() }).safeParse({ id: paymentId, reason });
  if (!parsed.success) return { ok: false, error: "Invalid request." };
  if (!approve && !parsed.data.reason) return { ok: false, error: "Give a reason so the applicant knows what to fix." };

  const { supabase } = await requireStaff(["super_admin", "manager", "accounts"]);
  const { error } = await supabase.rpc("staff_review_payment", { p_payment: parsed.data.id, p_approve: approve, p_reason: parsed.data.reason ?? null });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true, message: approve ? "Payment verified." : "Payment rejected. The applicant can upload a new receipt." };
}
