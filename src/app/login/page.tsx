import Image from "next/image";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getProfile()) redirect("/");
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-8">
      <div className="flex flex-col items-center gap-1.5 text-center">
        <Image src="/brand-mark.svg" alt="" width={40} height={40} priority />
        <h1 className="font-mono text-[46px] leading-none font-bold tracking-[-0.03em]">SANA SINI</h1>
        <p className="font-mono text-[11px] leading-[1.3] font-bold tracking-[0.06em] uppercase">Log Stok Harian</p>
      </div>
      <section className="flex flex-col gap-4 rounded-2xl bg-card p-5">
        <p className="text-sm text-muted-foreground">Masuk untuk mencatat stok.</p>
        <LoginForm />
      </section>
    </main>
  );
}
