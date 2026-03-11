import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VentiForge | VM Installer",
  description: "Enterprise VM Provisioning via Terraform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <main>{children}</main>
      </body>
    </html>
  );
}
