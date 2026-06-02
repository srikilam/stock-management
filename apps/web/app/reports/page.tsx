import { AppShell } from "@/components/layout/app-shell";
import { ReportModule } from "@/modules/reports/report-module";

export default function ReportsPage() {
  return (
    <AppShell activeSection="reports">
      <ReportModule />
    </AppShell>
  );
}
