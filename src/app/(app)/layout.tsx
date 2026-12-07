export default function AppLayout({ children }: LayoutProps<"/">) {
  return <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 pt-1 pb-8">{children}</main>;
}
