import { AppShell } from "@/components/layout/app-shell";
import { VanModule } from "@/modules/vans/van-module";

export default function VansPage() {
  return (
    <AppShell activeSection="vans">
      <VanModule />
    </AppShell>
  );
}
