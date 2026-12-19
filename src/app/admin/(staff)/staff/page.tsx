import { requireStaff } from "@/lib/admin";
import { relative, type StaffRole } from "@/lib/admin-labels";
import { Card, PageHeader } from "../ui";
import { AddStaffForm, StaffRowControls } from "./StaffControls";

export const metadata = { title: "Staff" };

type Row = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: StaffRole;
  programs: string[];
  is_active: boolean;
  in_round_robin: boolean;
  auth_user_id: string | null;
  last_assigned_at: string | null;
};

export default async function StaffPage() {
  const { supabase, staff } = await requireStaff(["super_admin"]);
  const [{ data }, { data: settings }] = await Promise.all([
    supabase.from("staff_users").select("id, name, email, phone, role, programs, is_active, in_round_robin, auth_user_id, last_assigned_at").order("is_active", { ascending: false }).order("role").order("name"),
    supabase.from("settings").select("auto_assign").single(),
  ]);
  const rows = (data ?? []) as Row[];

  return (
    <>
      <PageHeader
        title="Staff"
        subtitle={
          <>
            New leads are shared round-robin between active officers who cover the lead&apos;s program.{" "}
            {settings?.auto_assign === false && <strong className="text-amber-700">Auto-assign is off in Settings.</strong>}
          </>
        }
      />
      <Card title="Add a staff member" className="mb-6">
        <AddStaffForm />
        <p className="mt-3 text-xs text-muted">
          With a temporary password they sign in at <span className="font-mono">ikhlasedu.com/admin/login</span> → “Use password” straight away, then change it
          under My account. For someone already in the list, use <strong>Set password</strong>. Email sign-in links only work once SMTP is set up in Supabase.
        </p>
      </Card>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-slate-50 text-left text-xs text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Role</th>
              <th className="px-3 py-2 font-medium">Programs</th>
              <th className="px-3 py-2 font-medium">Round-robin</th>
              <th className="px-3 py-2 font-medium">Access</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={`border-t border-line ${r.is_active ? "" : "bg-slate-50 text-muted"}`}>
                <td className="px-3 py-2.5">
                  <p className="font-semibold text-navy-900">
                    {r.name} {r.id === staff.id && <span className="text-xs font-normal text-muted">(you)</span>}
                  </p>
                  <p className="text-xs text-muted">
                    {r.email}
                    {r.phone && <> · {r.phone}</>}
                  </p>
                  <p className="text-[11px] text-muted">
                    {!r.is_active ? (
                      "Deactivated"
                    ) : r.auth_user_id ? (
                      "Has signed in"
                    ) : (
                      <span className="text-amber-700">Hasn&apos;t signed in yet: give them a password with Set password</span>
                    )}
                    {r.last_assigned_at && <> · last lead {relative(r.last_assigned_at)}</>}
                  </p>
                </td>
                <StaffRowControls id={r.id} role={r.role} isActive={r.is_active} inRoundRobin={r.in_round_robin} programs={r.programs} isSelf={r.id === staff.id} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
