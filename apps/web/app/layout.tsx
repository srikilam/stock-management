import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Van Stock",
  description: "Van sales and stock management system",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full bg-neutral-50" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
