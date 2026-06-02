import { AppShell } from "@/components/layout/app-shell";
import { SalesModule } from "@/modules/sales/sales-module";

interface SalesPageProps {
  searchParams: Promise<{
    product?: string;
  }>;
}

export default async function SalesPage({ searchParams }: SalesPageProps) {
  const params = await searchParams;

  return (
    <AppShell activeSection="sales">
      <SalesModule selectedCode={params.product} />
    </AppShell>
  );
}
