import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { signOut } from "@/app/login/actions";

const initials = (nama: string) => {
  const words = nama.trim().split(/\s+/);
  return (words.length > 1 ? words[0][0] + words[1][0] : nama.trim().slice(0, 2)).toUpperCase();
};

const menuItem = "flex min-h-11 w-full items-center rounded-md px-3 text-left font-medium hover:bg-muted";

export async function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const user = await getCurrentUser();
  return (
    <header className="flex items-center justify-between gap-3 pt-2 pb-1">
      <div className="min-w-0">
        <h1 className="truncate font-mono text-[26px] leading-[1.15] font-bold tracking-[-0.02em]">{title}</h1>
        {subtitle && <p className="truncate text-xs font-medium text-muted-foreground">{subtitle}</p>}
      </div>
      <details className="relative shrink-0">
        <summary
          aria-label="Menu akun"
          className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border bg-card text-sm font-semibold [&::-webkit-details-marker]:hidden"
        >
          {initials(user.nama)}
        </summary>
        <div className="absolute right-0 z-10 mt-2 w-56 rounded-xl bg-card p-1 shadow-[0_8px_24px_-4px_rgb(0_0_0/0.1),0_2px_6px_rgb(0_0_0/0.05)]">
          <p className="truncate px-3 py-2 text-xs font-medium text-muted-foreground">{user.nama}</p>
          <Link href="/" className={menuItem}>Stok</Link>
          {user.role === "admin" && <Link href="/admin/users" className={menuItem}>Kelola user</Link>}
          <form action={signOut}>
            <button type="submit" className={menuItem}>Keluar</button>
          </form>
        </div>
      </details>
    </header>
  );
}
