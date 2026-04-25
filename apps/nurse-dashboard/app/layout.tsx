import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NORA Nurse Dashboard Demo",
  description: "Minimal live nurse dashboard demo UI for the NORA global final.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
