import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { PasswordForm, UserForm } from "../forms";

export default async function EditUserPage({ params }: PageProps<"/admin/users/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: user } = await supabase
    .from("profiles")
    .select("id, nama, email, role, location_id, active")
    .eq("id", id)
    .maybeSingle();
  if (!user) notFound();

  return (
    <>
      <PageHeader title="Ubah user" subtitle={user.email} />
      <section className="rounded-2xl bg-card p-4">
        <UserForm user={user} />
      </section>
      <section className="flex flex-col gap-4 rounded-2xl bg-card p-4">
        <h2 className="font-semibold">Ganti password</h2>
        <PasswordForm id={user.id} />
      </section>
    </>
  );
}
