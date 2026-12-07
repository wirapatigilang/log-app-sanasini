import Link from "next/link";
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
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Kelola user</h1>
        <Button asChild><Link href="/admin/users/new">Tambah user</Link></Button>
      </div>
      <ul className="divide-y rounded-lg border">
        {users?.map((u) => (
          <li key={u.id}>
            <Link href={`/admin/users/${u.id}`} className="flex min-h-11 items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{u.nama}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {u.email} · {u.role === "admin" ? "Admin" : `Staf ${lokasi[u.location_id!]}`}
                </p>
              </div>
              <Badge variant={u.active ? "secondary" : "destructive"}>{u.active ? "Aktif" : "Nonaktif"}</Badge>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
