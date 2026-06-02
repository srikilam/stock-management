import { AppShell } from "@/components/layout/app-shell";
import { ProductModule } from "@/modules/products/product-module";

export default function ProductsPage() {
  return (
    <AppShell activeSection="products">
      <ProductModule />
    </AppShell>
  );
}
