import Image from "next/image";
import Link from "next/link";
import { ChevronRight, ClipboardCheck, Package, TriangleAlert, Users } from "lucide-react";
import { AccountMenu } from "@/components/account-menu";
import { getCurrentUser, homePath, type Profile } from "@/lib/auth";
import { lastOpnameText, todayWib } from "@/lib/date";
import { opnameStatus } from "@/lib/opname";
import { createClient } from "@/lib/supabase/server";
import { CatatTiles } from "./catat/catat-tiles";

const LOCATION_NAME = { bar: "Bar", kitchen: "Kitchen" } as const;

export default async function BerandaPage() {
  const user = await getCurrentUser();
  return user.role === "admin" ? <AdminHome user={user} /> : <StaffHome user={user} />;
}

async function StaffHome({ user }: { user: Profile }) {
  const location = user.location_id ?? "bar";
  const supabase = await createClient();
  const [{ data: stock }, status] = await Promise.all([
    supabase.from("current_stock").select("is_kritis").eq("location_id", location),
    opnameStatus(supabase, [location]),
  ]);
  const opname = status[location];
  const total = stock?.length ?? 0;
  const kritis = stock?.filter((s) => s.is_kritis).length ?? 0;

  return (
    <>
      <header className="flex items-center justify-between pt-2">
        <Image src="/brand-mark.svg" alt="" width={36} height={36} priority />
        <div className="flex items-center gap-2">
          <span className="flex h-11 items-center gap-2 rounded-full border bg-card px-3.5 text-sm font-semibold">
            <span className="size-2 rounded-full bg-primary" aria-hidden />
            {LOCATION_NAME[location]}
          </span>
          <AccountMenu user={user} />
        </div>
      </header>

      <div className="flex flex-col items-center gap-1 py-1 text-center">
        <h1 className="font-heading text-[40px] leading-[1.05] font-extrabold tracking-[-0.03em]">SANA SINI</h1>
        <p className="font-mono text-[11px] font-bold tracking-[0.06em] text-primary uppercase">Log stok harian</p>
        <p className="text-xs font-medium text-muted-foreground">
          Halo {user.nama.trim().split(/\s+/)[0]} · {todayWib()}
        </p>
      </div>

      <CatatTiles />

      {!!opname.draftCounted && (
        <DraftCard location={location} counted={opname.draftCounted} total={total} />
      )}

      <section className="relative flex flex-col gap-4 overflow-hidden rounded-3xl border bg-card p-[18px]">
        <span
          aria-hidden
          className="pointer-events-none absolute top-[70px] -left-2 font-heading text-[60px] font-extrabold whitespace-nowrap text-primary opacity-5"
        >
          SANA SINI
        </span>
        <div className="relative flex items-center justify-between">
          <h2 className="font-heading text-xl leading-[1.25] font-bold tracking-[-0.015em]">Stok {LOCATION_NAME[location]}</h2>
          <Link href={homePath(user)} className="flex min-h-11 items-center text-sm font-semibold text-primary">
            Lihat semua ›
          </Link>
        </div>
        <div className="relative grid grid-cols-2 gap-3">
          <Stat value={total} label="barang" />
          <Stat value={kritis} label="kritis" className="text-primary" />
        </div>
        <p className="relative text-xs font-medium text-muted-foreground">{lastOpnameText(opname.lastAt, opname.lastBy)}</p>
      </section>
    </>
  );
}

function DraftCard({ location, counted, total }: { location: string; counted: number; total: number }) {
  return (
    <Link
      href={`/opname/${location}`}
      prefetch={false}
      className="flex items-center gap-3 rounded-3xl bg-primary p-[18px] text-primary-foreground active:scale-[0.98]"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#002324]">
        <ClipboardCheck className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-heading text-[17px] leading-[1.3] font-bold tracking-[-0.01em]">
          Lanjutkan opname {LOCATION_NAME[location as keyof typeof LOCATION_NAME]}
        </span>
        <span className="text-xs font-medium text-[#cce1e1]">
          {counted} dari {total} dihitung
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0" aria-hidden />
    </Link>
  );
}

function Stat({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <p className="flex flex-col gap-0.5">
      <span className={`font-mono text-[30px] leading-[1.1] font-bold tracking-[-0.03em] ${className ?? ""}`}>{value}</span>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
    </p>
  );
}

async function AdminHome({ user }: { user: Profile }) {
  const supabase = await createClient();
  const [{ data: stock }, { count: itemCount }, { count: userCount }, opname] = await Promise.all([
    supabase.from("current_stock").select("location_id, is_kritis"),
    supabase.from("items").select("id", { count: "exact", head: true }).eq("active", true),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("active", true),
    opnameStatus(supabase, ["bar", "kitchen"]),
  ]);
  const rows = stock ?? [];
  const count = (loc: string, kritisOnly = false) =>
    rows.filter((r) => r.location_id === loc && (!kritisOnly || r.is_kritis)).length;
  const kritisBar = count("bar", true);
  const kritisKitchen = count("kitchen", true);
  const kritis = kritisBar + kritisKitchen;

  return (
    <>
      <header className="-mx-4 -mt-1 flex flex-col gap-5 rounded-b-[32px] bg-primary px-4 pt-4 pb-6 text-primary-foreground">
        <div className="flex items-center justify-between">
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="font-mono text-[11px] font-bold tracking-[0.06em] text-[#5fa3a3] uppercase">Admin · Sana Sini</p>
            <h1 className="truncate font-heading text-xl leading-[1.25] font-bold tracking-[-0.015em]">
              Halo, {user.nama.trim().split(/\s+/)[0]}
            </h1>
            <p className="text-xs font-medium">{todayWib()}</p>
          </div>
          <AccountMenu user={user} />
        </div>
        <div className="flex items-center gap-3 pt-1">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-2.5">
            <p className="font-heading text-[26px] leading-[1.15] font-extrabold tracking-[-0.02em] uppercase">
              {kritis > 0 ? `${kritis} barang di bawah par` : "Semua stok aman"}
            </p>
            <p className="text-xs font-medium">
              Bar {kritisBar} · Kitchen {kritisKitchen}
            </p>
            <Link
              href={`/stok/${kritisKitchen > kritisBar ? "kitchen" : "bar"}`}
              className="flex items-center gap-1.5 rounded-full bg-card py-3 pr-3 pl-4 text-sm font-semibold text-primary"
            >
              Lihat stok
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          </div>
          <div className="flex size-28 shrink-0 flex-col items-center justify-center gap-0.5 rounded-3xl border border-[#5fa3a3] bg-[#003a3b]">
            <TriangleAlert className="size-[22px] text-[#5fa3a3]" aria-hidden />
            <span className="font-mono text-[30px] leading-[1.1] font-bold tracking-[-0.03em]">{kritis}</span>
            <span className="font-mono text-[11px] font-bold tracking-[0.06em] text-[#5fa3a3] uppercase">Kritis</span>
          </div>
        </div>
      </header>

      {(["bar", "kitchen"] as const).map(
        (loc) =>
          !!opname[loc].draftCounted && (
            <DraftCard key={loc} location={loc} counted={opname[loc].draftCounted!} total={count(loc)} />
          ),
      )}

      <section className="flex flex-col gap-3 pt-3">
        <h2 className="font-heading text-[17px] leading-[1.3] font-bold tracking-[-0.01em]">Kelola</h2>
        <div className="grid grid-cols-2 gap-2.5">
          <MenuTile href="/stok/bar" icon={ClipboardCheck} title="Bar" caption={`${count("bar")} barang`} />
          <MenuTile href="/stok/kitchen" icon={ClipboardCheck} title="Kitchen" caption={`${count("kitchen")} barang`} />
          <MenuTile href="/admin/barang" icon={Package} title="Barang" caption={`${itemCount ?? 0} aktif`} />
          <MenuTile href="/admin/users" icon={Users} title="User" caption={`${userCount ?? 0} aktif`} />
        </div>
      </section>
    </>
  );
}

function MenuTile({ href, icon: Icon, title, caption }: { href: string; icon: typeof Package; title: string; caption: string }) {
  return (
    <Link href={href} className="flex h-16 min-w-0 items-center gap-2.5 rounded-[18px] bg-card py-2 pr-2.5 pl-2 active:scale-[0.98]">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-primary-subtle text-primary">
        <Icon className="size-[22px]" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold">{title}</span>
        <span className="truncate text-xs font-medium text-muted-foreground">{caption}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
