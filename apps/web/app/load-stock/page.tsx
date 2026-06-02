import { AppShell } from "@/components/layout/app-shell";
import { LoadStockModule } from "@/modules/load-stock/load-stock-module";

interface LoadStockPageProps {
  searchParams: Promise<{
    product?: string;
  }>;
}

export default async function LoadStockPage({ searchParams }: LoadStockPageProps) {
  const params = await searchParams;

  return (
    <AppShell activeSection="load-stock">
      <LoadStockModule selectedCode={params.product} />
    </AppShell>
  );
}
