"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, House, Package, Plus, Users, Warehouse } from "lucide-react";
import { useCatat } from "@/app/(app)/catat/catat-sheet";
import { cn } from "cn";
import { fabClassName } from "@/components/fab";

type Item = { href: string; label: string; icon: typeof House; active: (p: string) => boolean };

/** DS3 Bottom Nav (docked tab bar) plus the Catat FAB floating above it on the right. */
export function BottomNav({ isAdmin, location }: { isAdmin: boolean; location: string }) {
  const pathname = usePathname();
  const { open } = useCatat();
  const items: Item[] = [
    { href: "/", label: "Beranda", icon: House, active: (p) => p === "/" },
    { href: `/stok/${location}`, label: "Stok", icon: Warehouse, active: (p) => p.startsWith("/stok") },
    ...(isAdmin
      ? [
          { href: "/admin/barang", label: "Barang", icon: Package, active: (p: string) => p.startsWith("/admin/barang") },
          { href: "/admin/users", label: "User", icon: Users, active: (p: string) => p.startsWith("/admin/users") },
        ]
      : [{ href: `/opname/${location}`, label: "Opname", icon: ClipboardCheck, active: (p: string) => p.startsWith("/opname") }]),
  ];
  // Opname and Belanja have their own sticky buttons; admin list pages have their own add FAB.
  const showFab = !["/opname", "/belanja", "/admin"].some((p) => pathname.startsWith(p));

  return (
    <>
      {showFab && (
        <button
          type="button"
          onClick={() => open()}
          className={fabClassName}
        >
          <Plus className="size-6" aria-hidden />
          Catat
        </button>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex h-[72px] w-full max-w-md items-center justify-around px-2">
          {items.map(({ href, label, icon: Icon, active }) => {
            const isActive = active(pathname);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  prefetch={href.startsWith("/opname") ? false : undefined} // opening opname starts a draft
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center gap-1 text-xs font-semibold",
                    isActive ? "text-teal-dark" : "text-muted-foreground",
                  )}
                >
                  <span className={cn("flex h-8 w-14 items-center justify-center rounded-[10px]", isActive && "bg-teal-subtle")}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
