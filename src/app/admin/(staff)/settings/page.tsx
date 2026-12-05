import { requireStaff } from "@/lib/admin";
import { PageHeader } from "../ui";
import { SettingsForm, type SettingsValues } from "./SettingsForm";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase } = await requireStaff(["super_admin"]);
  const { data } = await supabase.from("settings").select("session_name, fees, bank, deadlines, test_dates, auto_assign").single<SettingsValues>();
  if (!data) return <p className="text-sm text-red-700">Settings row is missing. Re-run the core schema migration.</p>;

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" subtitle="Fees, bank details and dates. Changes apply to the applicant portal immediately." />
      <SettingsForm values={data} />
    </div>
  );
}
