import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NORA Bedside Demo",
  description: "Minimal live bedside demo UI for the NORA global final.",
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
