import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Real-Time Collaborative Workspace & Live Data Grid",
  description:
    "Next.js 16, React 19, AG Grid, Socket.IO, TanStack Query, Zustand, and Framer Motion real-time operations workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-slate-950 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}