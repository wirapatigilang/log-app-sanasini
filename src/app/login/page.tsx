import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getProfile()) redirect("/");
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Log Stok Sana Sini</h1>
        <p className="text-muted-foreground">Masuk untuk mencatat stok.</p>
      </div>
      <LoginForm />
    </main>
  );
}
