import { AdminDataProvider } from "@/components/providers/admin-data-provider";
import { ClerkEnquiryProvider } from "@/components/providers/clerk-enquiry-provider";

export default function ClerkLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminDataProvider>
      <ClerkEnquiryProvider>{children}</ClerkEnquiryProvider>
    </AdminDataProvider>
  );
}
