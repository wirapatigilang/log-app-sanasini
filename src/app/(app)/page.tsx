import Link from "next/link";
import { ChevronRight, Package, ShoppingCart, Users, Warehouse } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser, homePath, type Profile } from "@/lib/auth";
import { startOfTodayWib } from "@/lib/date";
import { opnameStatus } from "@/lib/opname";
import { todayPurchase } from "@/lib/purchase";
import { createClient } from "@/lib/supabase/server";
import { StockItem } from "./stok/[lokasi]/stock-list";
import { TodayList } from "./stok/[lokasi]/today-list";
import { loadToday } from "./stok/[lokasi]/today";

const LOCATION_NAME = { bar: "Bar", kitchen: "Kitchen" } as const;
const firstName = (nama: string) => nama.trim().split(/\s+/)[0];

export default async function BerandaPage() {
  const user = await getCurrentUser();
  return user.role === "admin" ? <AdminHome user={user} /> : <StaffHome user={user} />;
}

async function StaffHome({ user }: { user: Profile }) {
  const location = user.location_id ?? "bar";
  const supabase = await createClient();
  const [{ data: stock }, status, today, purchase] = await Promise.all([
    supabase
      .from("current_stock")
      .select("item_id, nama, satuan, par_level, stok, is_kritis")
      .eq("location_id", location)
      .order("nama"),
    opnameStatus(supabase, [location]),
    loadToday(supabase, location, user),
    todayPurchase(supabase),
  ]);
  const opname = status[location];
  const rows = stock ?? [];
  const kritis = rows.filter((s) => s.is_kritis);

  return (
    <>
      <PageHeader title={`Halo, ${firstName(user.nama)}`} subtitle={`Staf ${LOCATION_NAME[location]}`} />
      <Stats items={[[kritis.length, "Kritis", true], [rows.length, "Barang"], [today.length, "Catatan hari ini"]]} />
      {!!opname.draftCounted && <DraftCard location={location} counted={opname.draftCounted} total={rows.length} />}
      <PurchaseCard {...purchase} />

      {kritis.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionTitle title="Perlu dibeli" href={homePath(user)} link="Lihat stok" />
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {kritis.slice(0, 3).map((r) => (
              <StockItem key={r.item_id} row={r} />
            ))}
          </ul>
        </section>
      )}

      <TodayList rows={today} title="Catatan hari ini" />
    </>
  );
}

function Stats({ items }: { items: [number, string, boolean?][] }) {
  return (
    <section className="grid grid-cols-3 gap-2 rounded-2xl border bg-card p-4">
      {items.map(([value, label, accent]) => (
        <p key={label} className="flex flex-col">
          <span className={`text-xl font-semibold tabular-nums ${accent && value > 0 ? "text-primary" : ""}`}>{value}</span>
          <span className="text-sm text-muted-foreground">{label}</span>
        </p>
      ))}
    </section>
  );
}

function SectionTitle({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-lg font-semibold">{title}</h2>
      <Link href={href} className="flex min-h-11 items-center text-sm font-semibold text-teal-dark">
        {link}
      </Link>
    </div>
  );
}

function PurchaseCard({ listId, done, bought, total, time }: Awaited<ReturnType<typeof todayPurchase>>) {
  return (
    <Link href="/belanja" className="flex items-center gap-3 rounded-2xl border bg-card p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-teal-subtle text-teal-dark">
        <ShoppingCart className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Daftar belanja hari ini</span>
        <span className="block text-sm text-muted-foreground">
          {!listId ? `Dibuat otomatis pukul ${time}` : done ? "Selesai" : `${bought} dari ${total} sudah dibeli`}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

function DraftCard({ location, counted, total }: { location: keyof typeof LOCATION_NAME; counted: number; total: number }) {
  return (
    <section className="flex items-center gap-3 rounded-2xl border bg-card p-4">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Opname {LOCATION_NAME[location]} belum selesai</p>
        <p className="text-sm text-muted-foreground">
          {counted} dari {total} barang sudah dihitung
        </p>
      </div>
      <Link href={`/opname/${location}`} prefetch={false} className={buttonVariants({ variant: "outline" })}>
        Lanjutkan
      </Link>
    </section>
  );
}

async function AdminHome({ user }: { user: Profile }) {
  const supabase = await createClient();
  const [{ data: stock }, { count: itemCount }, { count: userCount }, { count: todayCount }, opname, purchase] = await Promise.all([
    supabase.from("current_stock").select("location_id, is_kritis"),
    supabase.from("items").select("id", { count: "exact", head: true }).eq("active", true),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("active", true),
    supabase
      .from("stock_movements")
      .select("id", { count: "exact", head: true })
      .is("deleted_at", null)
      .gte("created_at", startOfTodayWib()),
    opnameStatus(supabase, ["bar", "kitchen"]),
    todayPurchase(supabase),
  ]);
  const rows = stock ?? [];
  const count = (loc: string, kritisOnly = false) =>
    rows.filter((r) => r.location_id === loc && (!kritisOnly || r.is_kritis)).length;
  const kritisBar = count("bar", true);
  const kritisKitchen = count("kitchen", true);

  return (
    <>
      <PageHeader title={`Halo, ${firstName(user.nama)}`} subtitle="Admin" />
      <Stats items={[[kritisBar + kritisKitchen, "Kritis", true], [itemCount ?? 0, "Barang aktif"], [todayCount ?? 0, "Catatan hari ini"]]} />
      <PurchaseCard {...purchase} />
      {(["bar", "kitchen"] as const).map(
        (loc) =>
          !!opname[loc].draftCounted && (
            <DraftCard key={loc} location={loc} counted={opname[loc].draftCounted!} total={count(loc)} />
          ),
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Kelola</h2>
        <div className="grid grid-cols-2 gap-3">
          <MenuTile href="/stok/bar" icon={Warehouse} title="Stok Bar" caption={`${count("bar")} barang, ${kritisBar} kritis`} />
          <MenuTile href="/stok/kitchen" icon={Warehouse} title="Stok Kitchen" caption={`${count("kitchen")} barang, ${kritisKitchen} kritis`} />
          <MenuTile href="/admin/barang" icon={Package} title="Barang" caption={`${itemCount ?? 0} aktif`} />
          <MenuTile href="/admin/users" icon={Users} title="User" caption={`${userCount ?? 0} aktif`} />
        </div>
      </section>
    </>
  );
}

function MenuTile({ href, icon: Icon, title, caption }: { href: string; icon: typeof Package; title: string; caption: string }) {
  return (
    <Link href={href} className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 active:scale-[0.98]">
      <span className="flex size-10 items-center justify-center rounded-[10px] bg-teal-subtle text-teal-dark">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-semibold">{title}</span>
        <span className="truncate text-sm text-muted-foreground">{caption}</span>
      </span>
    </Link>
  );
}

