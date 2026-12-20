"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenText } from "lucide-react";

export function GuideShortcut() {
  const pathname = usePathname();
  if (pathname === "/giris" || pathname === "/kullanim-kilavuzu.html") return null;

  return <Link
    href="/kullanim-kilavuzu.html"
    aria-label="Kullanım rehberini aç"
    className="fixed bottom-4 right-4 z-50 inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white shadow-lg ring-1 ring-white/70 hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
  >
    <BookOpenText size={18} aria-hidden="true"/>
    <span>Kullanım rehberi</span>
  </Link>;
}
