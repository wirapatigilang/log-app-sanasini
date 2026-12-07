import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
      <Button asChild><Link href="/admin/users/new"><Plus aria-hidden />Tambah user</Link></Button>
      <ul className="divide-y overflow-hidden rounded-2xl bg-card">
        {users?.map((u) => (
          <li key={u.id}>
            <Link href={`/admin/users/${u.id}`} className="flex min-h-11 items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50">
              <div className="min-w-0">
                <p className="truncate font-semibold">{u.nama}</p>
                <p className="truncate text-xs font-medium text-muted-foreground">
                  {u.email} · {u.role === "admin" ? "Admin" : `Staf ${lokasi[u.location_id!]}`}
                </p>
              </div>
              <Badge variant={u.active ? "secondary" : "outline"}>{u.active ? "Aktif" : "Nonaktif"}</Badge>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
