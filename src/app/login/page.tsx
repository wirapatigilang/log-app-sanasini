import Image from "next/image";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getProfile()) redirect("/");
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-6 pt-24 pb-8">
      <div className="flex flex-col gap-4">
        <Image src="/brand/logo-sana-sini.webp" alt="Sana Sini" width={200} height={110} priority />
        <div>
          <h1 className="text-xl leading-7 font-semibold">Masuk ke Log Stok</h1>
          <p className="text-muted-foreground">Sana Sini, Bar &amp; Kitchen</p>
        </div>
      </div>
      <LoginForm />
      <p className="text-sm text-muted-foreground">Lupa password? Hubungi admin untuk reset.</p>
    </main>
  );
}
