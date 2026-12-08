import { getCurrentUser } from "@/lib/auth";
import { AccountMenu } from "@/components/account-menu";

export async function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const user = await getCurrentUser();
  return (
    <header className="flex items-center justify-between gap-3 pt-2 pb-1">
      <div className="min-w-0">
        <h1 className="truncate font-heading text-[26px] leading-[1.15] font-extrabold tracking-[-0.02em]">{title}</h1>
        {subtitle && <p className="truncate text-xs font-medium text-muted-foreground">{subtitle}</p>}
      </div>
      <AccountMenu user={user} />
    </header>
  );
}
