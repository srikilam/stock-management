import { AppShell } from "@/components/layout/app-shell";
import { DashboardModule } from "@/modules/dashboard/dashboard-module";

export default function Home() {
  return (
    <AppShell activeSection="dashboard">
      <DashboardModule />
    </AppShell>
  );
}
