"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Package, Plus, Users } from "lucide-react";
import { useCatat } from "@/app/(app)/catat/catat-sheet";
import { cn } from "cn";

type Item = { href: string; label: string; icon: typeof House; active: (p: string) => boolean };

const stok = (href: string): Item => ({
  href, label: "Stok", icon: House, active: (p) => p === "/" || p.startsWith("/stok"),
});
const adminItems: Item[] = [
  { href: "/admin/barang", label: "Barang", icon: Package, active: (p) => p.startsWith("/admin/barang") },
  { href: "/admin/users", label: "User", icon: Users, active: (p) => p.startsWith("/admin/users") },
];

export function BottomNav({ isAdmin, stokHref }: { isAdmin: boolean; stokHref: string }) {
  const pathname = usePathname();
  const { open } = useCatat();
  const link = ({ href, label, icon: Icon, active }: Item) => {
    const isActive = active(pathname);
    return (
      <li key={href} className="flex-1">
        <Link
          href={href}
          aria-current={isActive ? "page" : undefined}
          className={cn(
            "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-medium",
            isActive ? "text-foreground" : "text-muted-foreground",
          )}
        >
          <Icon className="size-5" aria-hidden />
          {label}
        </Link>
      </li>
    );
  };
  const catat = (
    <li key="catat" className="flex flex-1 justify-center">
      <button
        type="button"
        onClick={open}
        aria-label="Catat"
        className="-mt-7 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg"
      >
        <Plus className="size-7" aria-hidden />
      </button>
    </li>
  );

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md px-4 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
      <ul className="flex items-center justify-around rounded-2xl bg-card p-1 shadow-[0_8px_24px_-4px_rgb(0_0_0/0.12),0_2px_6px_rgb(0_0_0/0.06)]">
        {isAdmin
          ? [link(stok(stokHref)), link(adminItems[0]), catat, link(adminItems[1])]
          : [link(stok(stokHref)), catat]}
      </ul>
    </nav>
  );
}
