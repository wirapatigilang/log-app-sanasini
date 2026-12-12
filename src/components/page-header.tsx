import { getCurrentUser } from "@/lib/auth";
import { AccountMenu } from "@/components/account-menu";

/** DS3 App Bar (Main): small context line above the title, avatar on the right. */
export async function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const user = await getCurrentUser();
  return (
    <header className="flex items-center justify-between gap-3 pt-3 pb-1">
      <div className="min-w-0">
        {subtitle && <p className="truncate text-sm text-muted-foreground">{subtitle}</p>}
        <h1 className="truncate text-xl leading-7 font-semibold">{title}</h1>
      </div>
      <AccountMenu user={user} />
    </header>
  );
}
