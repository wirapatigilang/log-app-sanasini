"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Package, Users } from "lucide-react";
import { cn } from "cn";

const items = [
  { href: "/", label: "Stok", icon: House, active: (p: string) => p === "/" || p.startsWith("/stok") },
  { href: "/admin/barang", label: "Barang", icon: Package, active: (p: string) => p.startsWith("/admin/barang") },
  { href: "/admin/users", label: "User", icon: Users, active: (p: string) => p.startsWith("/admin/users") },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md px-4 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
      <ul className="flex items-center justify-around rounded-2xl bg-card p-1 shadow-[0_8px_24px_-4px_rgb(0_0_0/0.12),0_2px_6px_rgb(0_0_0/0.06)]">
        {items.map(({ href, label, icon: Icon, active }) => {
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
        })}
      </ul>
    </nav>
  );
}
