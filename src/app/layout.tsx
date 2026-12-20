import type { Metadata } from "next";
import "./globals.css";
import { GuideShortcut } from "@/components/guide-shortcut";

export const metadata: Metadata = {
  title: "Hayır Takip",
  description: "Yardım kampanyaları ve bağış takibi"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="tr"><body>{children}<GuideShortcut/></body></html>;
}
