import type { ReactNode } from "react";
import ClientLayout from "./client-layout";

export const metadata = {
  title: "AI Video Studio",
  description: "Self-hosted AI video production workspace",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
