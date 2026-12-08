"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, House, Package, Plus, Users, Warehouse } from "lucide-react";
import { useCatat } from "@/app/(app)/catat/catat-sheet";
import { cn } from "cn";

type Item = { href: string; label: string; icon: typeof House; active: (p: string) => boolean };

export function BottomNav({ isAdmin, location }: { isAdmin: boolean; location: string }) {
  const pathname = usePathname();
  const { open } = useCatat();
  const items: (Item | "catat")[] = [
    { href: "/", label: "Beranda", icon: House, active: (p) => p === "/" },
    { href: `/stok/${location}`, label: "Stok", icon: Warehouse, active: (p) => p.startsWith("/stok") },
    "catat",
    ...(isAdmin
      ? [
          { href: "/admin/barang", label: "Barang", icon: Package, active: (p: string) => p.startsWith("/admin/barang") },
          { href: "/admin/users", label: "User", icon: Users, active: (p: string) => p.startsWith("/admin/users") },
        ]
      : [{ href: `/opname/${location}`, label: "Opname", icon: ClipboardCheck, active: (p: string) => p.startsWith("/opname") }]),
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
      <ul
        className={cn(
          "flex h-16 items-center rounded-full border bg-card p-2 shadow-[0_8px_24px_-4px_rgb(0_0_0/0.1),0_2px_6px_rgb(0_0_0/0.05)]",
          isAdmin ? "justify-between" : "justify-around",
        )}
      >
        {items.map((item) => {
          if (item === "catat") {
            return (
              <li key="catat">
                <button
                  type="button"
                  onClick={() => open()}
                  aria-label="Catat"
                  className="flex size-12 items-center justify-center rounded-full text-foreground hover:bg-muted"
                >
                  <Plus className="size-6" aria-hidden />
                </button>
              </li>
            );
          }
          const { href, label, icon: Icon } = item;
          const isActive = item.active(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                prefetch={href.startsWith("/opname") ? false : undefined} // opening opname starts a draft
                aria-label={label}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex h-12 items-center justify-center gap-2 rounded-full",
                  isActive ? "bg-primary pr-5 pl-4 text-primary-foreground" : "w-12 text-foreground hover:bg-muted",
                )}
              >
                <Icon className={isActive ? "size-5" : "size-6"} aria-hidden />
                {isActive && <span className="text-sm font-semibold">{label}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
