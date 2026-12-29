import type { Metadata } from "next";
import { Archivo_Black, Bricolage_Grotesque, Fraunces, Geist } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
// only for post covers without a picture
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: "600", preload: false });
const archivo = Archivo_Black({ variable: "--font-archivo", subsets: ["latin"], weight: "400", preload: false });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], weight: "800", preload: false });

export const metadata: Metadata = { title: { default: "Content OS", template: "%s · Content OS" }, description: "Run your content agency in one place.", robots: { index: false } };

/** Runs before the page is drawn, so a dark page never flashes white. What clients see is always light. */
const DARK = `try{if(!/^\\/(portal|book|contract|onboarding|sandbox)\\//.test(location.pathname)){var t=localStorage.getItem("theme");if(t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geist.variable} ${fraunces.variable} ${archivo.variable} ${bricolage.variable} h-full antialiased`}>
      <head><script dangerouslySetInnerHTML={{ __html: DARK }} /></head>
      <body className="min-h-full text-sm">{children}<Toaster position="bottom-right" mobileOffset={{ bottom: 88 }} /></body>
    </html>
  );
}
