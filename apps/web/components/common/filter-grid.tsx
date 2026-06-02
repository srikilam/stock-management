export function FilterGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-3 border-b border-neutral-200 p-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
      {children}
    </div>
  );
}
