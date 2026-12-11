import type { Metadata } from "next";
import { Libre_Franklin } from "next/font/google";
import ReportProblem from "@/fp/components/ReportProblem";
import "@/fp/globals.css";
import { asset } from "@/fp/assets";

const font = Libre_Franklin({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: "TAISI Fellowship Portal",
  description: "Readings, notes and attendance for the TAISI AI safety fellowship.",
  robots: { index: false, follow: false },
  icons: { icon: [{ url: asset("/favicon.svg"), type: "image/svg+xml" }, { url: asset("/favicon.ico") }], apple: asset("/apple-touch-icon.png") },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body className="min-h-screen">
        {children}
        <ReportProblem />
      </body>
    </html>
  );
}
