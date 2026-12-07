import { PageHeader } from "@/components/page-header";
import { UserForm } from "../forms";

export default function NewUserPage() {
  return (
    <>
      <PageHeader title="Tambah user" />
      <section className="rounded-2xl bg-card p-4">
        <UserForm />
      </section>
    </>
  );
}
