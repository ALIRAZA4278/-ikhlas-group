"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { friendly, requireStaff, type ActionResult } from "@/lib/admin";

const money = z
  .string()
  .trim()
  .transform((v) => v.replace(/[,\s]/g, ""))
  .pipe(z.union([z.literal(""), z.string().regex(/^\d{1,7}$/, "Fees must be whole rupees.")]))
  .transform((v) => (v === "" ? null : Number(v)));
const text = (max: number) => z.string().trim().max(max).transform((v) => v || null);
const date = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).transform((v) => v || null);

const Settings = z.object({
  session_name: z.string().trim().min(4).max(20),
  fee_DPT: money,
  fee_BSN: money,
  bank_title: text(100),
  bank_name: text(100),
  bank_account: text(40),
  bank_iban: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s/g, "").toUpperCase())
    .pipe(z.union([z.literal(""), z.string().regex(/^PK\d{2}[A-Z]{4}\d{16}$/, "IBAN should look like PK36SCBL0000001123456702.")]))
    .transform((v) => v || null),
  applications_close: date,
  test_DPT: date,
  test_BSN: date,
  auto_assign: z.literal("on").optional(),
});

export async function saveSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = Settings.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues.find((i) => !i.message.startsWith("Invalid"))?.message ?? "Check the highlighted values." };
  const d = parsed.data;

  const { supabase } = await requireStaff(["super_admin"]);
  const { error } = await supabase
    .from("settings")
    .update({
      session_name: d.session_name,
      fees: { DPT: d.fee_DPT, BSN: d.fee_BSN },
      bank: { title: d.bank_title, bank: d.bank_name, account: d.bank_account, iban: d.bank_iban },
      deadlines: { applications_close: d.applications_close },
      test_dates: { DPT: d.test_DPT, BSN: d.test_BSN },
      auto_assign: d.auto_assign === "on",
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true, message: "Saved. Applicants see the new fee and bank details straight away." };
}
