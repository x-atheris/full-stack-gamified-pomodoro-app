import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter, JetBrains_Mono, Sora } from "next/font/google";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--ff-sans" });
const display = Sora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--ff-display",
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--ff-mono",
});

export const metadata: Metadata = {
  title: "Aura — Deep Focus Study Timer",
  description:
    "Pomodoro study timer for students. Build your aura, block distractions, and enter deep flow.",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Aura" },
};

export const viewport: Viewport = {
  themeColor: "#07070d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${sans.variable} ${display.variable} ${mono.variable} bg-[#07070d] font-sans text-zinc-200 antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
