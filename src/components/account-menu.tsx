import { signOut } from "@/app/login/actions";
import type { Profile } from "@/lib/auth";

const initials = (nama: string) => {
  const words = nama.trim().split(/\s+/);
  return (words.length > 1 ? words[0][0] + words[1][0] : nama.trim().slice(0, 2)).toUpperCase();
};

export function AccountMenu({ user }: { user: Profile }) {
  return (
    <details className="relative shrink-0">
      <summary
        aria-label="Menu akun"
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full bg-teal-subtle text-sm font-semibold text-teal-dark [&::-webkit-details-marker]:hidden"
      >
        {initials(user.nama)}
      </summary>
      <div className="absolute right-0 z-10 mt-2 w-56 rounded-[10px] bg-card p-1 text-foreground shadow-[0_8px_24px_-4px_rgb(0_0_0/0.1),0_2px_6px_rgb(0_0_0/0.05)]">
        <p className="truncate px-3 py-2 text-xs font-medium text-muted-foreground">{user.nama}</p>
        <form action={signOut}>
          <button type="submit" className="flex min-h-11 w-full items-center rounded-md px-3 text-left font-medium hover:bg-muted">
            Keluar
          </button>
        </form>
      </div>
    </details>
  );
}
