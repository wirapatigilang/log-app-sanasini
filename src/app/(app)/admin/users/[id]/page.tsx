import { notFound } from "next/navigation";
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
      <h1 className="text-xl font-semibold">{user.nama}</h1>
      <UserForm user={user} />
      <hr />
      <h2 className="font-semibold">Ganti password</h2>
      <PasswordForm id={user.id} />
    </>
  );
}
