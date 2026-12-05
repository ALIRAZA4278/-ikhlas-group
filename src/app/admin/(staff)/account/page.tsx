import { requireStaff } from "@/lib/admin";
import { ROLE_HELP, ROLE_LABEL } from "@/lib/admin-labels";
import { Card, PageHeader } from "../ui";
import { PasswordForm } from "./PasswordForm";

export const metadata = { title: "My account" };

export default async function AccountPage({ searchParams }: PageProps<"/admin/account">) {
  const { staff } = await requireStaff();
  const welcome = (await searchParams).welcome === "1";

  return (
    <div className="max-w-xl space-y-6">
      <PageHeader title="My account" />
      {welcome && (
        <p role="status" className="rounded-lg bg-teal-50 p-4 text-sm text-teal-900">
          Welcome to IKHLAS Admin, {staff.name.split(" ")[0]}. Set a password below so you can sign in without an email link next time.
        </p>
      )}
      <Card title="Profile">
        <dl className="grid grid-cols-[6rem_1fr] gap-y-1 text-sm">
          <dt className="text-muted">Name</dt>
          <dd>{staff.name}</dd>
          <dt className="text-muted">Email</dt>
          <dd>{staff.email}</dd>
          <dt className="text-muted">Role</dt>
          <dd>
            {ROLE_LABEL[staff.role]}
            <span className="block text-xs text-muted">{ROLE_HELP[staff.role]}</span>
          </dd>
          <dt className="text-muted">Programs</dt>
          <dd>{staff.programs.map((p) => (p === "BSN" ? "BS Nursing" : p)).join(", ")}</dd>
        </dl>
      </Card>
      <Card title={welcome ? "Set your password" : "Change password"}>
        <PasswordForm />
      </Card>
    </div>
  );
}
