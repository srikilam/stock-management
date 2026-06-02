import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PageShellProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function PageShell({
  title,
  description,
  action,
  children,
}: PageShellProps) {
  return (
    <section className="grid gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-950">{title}</h1>
          <p className="mt-1 text-sm text-neutral-500">{description}</p>
        </div>
        {action}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">{children}</CardContent>
      </Card>
    </section>
  );
}
