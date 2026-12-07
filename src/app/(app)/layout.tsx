import { getCurrentUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await getCurrentUser(); // every (app) page requires a valid profile (plan); cached per request
  return <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 pt-1 pb-8">{children}</main>;
}
