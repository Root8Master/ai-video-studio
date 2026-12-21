import type { ReactNode } from "react";

export const metadata = {
  title: "AI Video Studio",
  description: "Self-hosted AI video production workspace"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body style={{margin:0,fontFamily:"Arial, sans-serif",background:"#0b1020",color:"#f4f6fb"}}>{children}</body></html>;
}
