import { AdminDataProvider } from "@/components/providers/admin-data-provider";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminDataProvider>{children}</AdminDataProvider>;
}
