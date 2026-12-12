"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { createUser, setPassword, updateUser, type FormState } from "./actions";

type User = { id: string; nama: string; email: string; role: "admin" | "staf"; location_id: string | null; active: boolean };

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function Status({ state }: { state: FormState }) {
  if (state.error) return <p role="alert" className="text-sm text-destructive">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-sm text-teal-dark">{state.ok}</p>;
  return null;
}

export function UserForm({ user }: { user?: User }) {
  const [state, action, pending] = useActionState<FormState, FormData>(user ? updateUser : createUser, {});
  const [role, setRole] = useState(user?.role ?? "staf");
  return (
    <form action={action} className="flex flex-col gap-4">
      {user && <input type="hidden" name="id" value={user.id} />}
      <Field label="Nama">
        <Input name="nama" defaultValue={user?.nama} maxLength={80} required />
      </Field>
      {user ? (
        <Field label="Email">
          <p className="text-muted-foreground">{user.email}</p>
        </Field>
      ) : (
        <>
          <Field label="Email">
            <Input name="email" type="email" autoComplete="off" required />
          </Field>
          <Field label="Password awal">
            <Input name="password" type="password" minLength={8} autoComplete="new-password" required />
          </Field>
        </>
      )}
      <Field label="Peran">
        <Select name="role" value={role} onValueChange={(v) => setRole(v as "admin" | "staf")}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="staf">Staf</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      {role === "staf" && (
        <Field label="Lokasi">
          <Select name="location" defaultValue={user?.location_id ?? undefined}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Pilih lokasi" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="bar">Bar</SelectItem>
              <SelectItem value="kitchen">Kitchen</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      )}
      {user && (
        <label className="flex min-h-11 items-center justify-between gap-4">
          <span>Aktif</span>
          <Switch name="active" defaultChecked={user.active} />
        </label>
      )}
      <Status state={state} />
      <Button type="submit" disabled={pending}>{user ? "Simpan" : "Tambah user"}</Button>
    </form>
  );
}

export function PasswordForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setPassword, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Password baru">
        <Input name="password" type="password" minLength={8} autoComplete="new-password" required />
      </Field>
      <Status state={state} />
      <Button type="submit" variant="outline" disabled={pending}>Ganti password</Button>
    </form>
  );
}
