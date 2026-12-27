import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });

export const metadata: Metadata = { title: { default: "Content OS", template: "%s · Content OS" }, description: "Run your content agency in one place.", robots: { index: false } };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} dark h-full antialiased`}>
      <body className="min-h-full text-sm">{children}<Toaster theme="dark" position="bottom-right" /></body>
    </html>
  );
}
