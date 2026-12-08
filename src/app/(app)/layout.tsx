import { getCurrentUser } from "@/lib/auth";
import { AdminNav } from "@/components/admin-nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser(); // every (app) page requires a valid profile (plan); cached per request
  const isAdmin = user.role === "admin";
  return (
    <>
      <main
        className={`mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 pt-1 ${isAdmin ? "pb-28" : "pb-8"}`}
      >
        {children}
      </main>
      {isAdmin && <AdminNav />}
    </>
  );
}
