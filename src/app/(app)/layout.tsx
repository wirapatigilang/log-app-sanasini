import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getCurrentUser, homePath } from "@/lib/auth";
import { signOut } from "@/app/login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <header className="flex items-center justify-between gap-2 border-b px-4 py-2">
        <Link href={homePath(user)} className="flex min-h-11 items-center truncate font-medium">
          {user.nama}
        </Link>
        <div className="flex items-center">
          {user.role === "admin" && (
            <Button asChild variant="ghost">
              <Link href="/admin/users">User</Link>
            </Button>
          )}
          <form action={signOut}>
            <Button type="submit" variant="ghost">
              Keluar
            </Button>
          </form>
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-4 p-4">{children}</main>
    </div>
  );
}
