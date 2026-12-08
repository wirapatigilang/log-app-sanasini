import { getCurrentUser } from "@/lib/auth";
import { BottomNav } from "@/components/bottom-nav";
import { ServiceWorker } from "@/lib/sw-register";
import { CatatProvider } from "./catat/catat-sheet";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser(); // every (app) page requires a valid profile (plan); cached per request
  const isAdmin = user.role === "admin";
  return (
    <CatatProvider isAdmin={isAdmin} ownLocation={user.location_id}>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 pt-1 pb-28">{children}</main>
      <BottomNav isAdmin={isAdmin} location={user.location_id ?? "bar"} />
      <ServiceWorker />
    </CatatProvider>
  );
}
