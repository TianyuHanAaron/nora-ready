import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "NORA Admin Console",
  description: "Pilot administration surface for NORA configuration and audit review.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
