import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { fabClassName } from "@/components/fab";
import { PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";

const lokasi: Record<string, string> = { bar: "Bar", kitchen: "Kitchen" };

export default async function UsersPage() {
  const supabase = await createClient();
  const { data: users } = await supabase
    .from("profiles")
    .select("id, nama, email, role, location_id, active")
    .order("nama");

  return (
    <>
      <PageHeader title="User" subtitle={`${users?.length ?? 0} user`} />
      <Link href="/admin/users/new" className={fabClassName}>
        <Plus className="size-6" aria-hidden />
        User
      </Link>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {users?.map((u) => (
          <li key={u.id}>
            <Link href={`/admin/users/${u.id}`} className="flex min-h-11 items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50">
              <div className="min-w-0">
                <p className="truncate font-semibold">{u.nama}</p>
                <p className="truncate text-sm text-muted-foreground">{u.email}</p>
              </div>
              <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
                {!u.active ? "Nonaktif" : u.role === "admin" ? "Admin" : `Staf ${lokasi[u.location_id!]}`}
                <ChevronRight className="size-5" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
