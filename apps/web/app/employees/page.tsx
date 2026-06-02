import { AppShell } from "@/components/layout/app-shell";
import { EmployeeModule } from "@/modules/employees/employee-module";

export default function EmployeesPage() {
  return (
    <AppShell activeSection="employees">
      <EmployeeModule />
    </AppShell>
  );
}
