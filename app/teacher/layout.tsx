import { TeacherDataProvider } from "@/components/providers/teacher-data-provider";

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <TeacherDataProvider>{children}</TeacherDataProvider>;
}
