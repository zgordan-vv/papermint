// src/app/layout.tsx

import type { Metadata } from "next";
import { Inter, Outfit, Playfair_Display } from "next/font/google";
import "./globals.css";
import Link from "next/link";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair" });

export const metadata: Metadata = {
  title: "PaperMint — Research-to-Business Pipeline",
  description: "Transform academic research into actionable business ideas.",
};

import { cookies } from 'next/headers'
import { PasswordGate } from '@/components/PasswordGate'

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies()
  const isAuthenticated = cookieStore.get('papermint_session')?.value === 'authenticated'

  if (!isAuthenticated) {
    return (
      <html lang="en" className={`${inter.variable} ${outfit.variable} ${playfair.variable} h-full`}>
        <body className="h-full font-sans antialiased bg-[#fafaf8]">
          <PasswordGate />
        </body>
      </html>
    )
  }

  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable} ${playfair.variable} scroll-smooth`}>
      <body className="font-sans antialiased text-stone-900 bg-[#fafaf8]">
        <nav className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 bg-white/80 backdrop-blur-3xl border border-stone-200 px-2 py-2 rounded-full shadow-2xl flex items-center gap-1">
          <Link href="/" className="px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest text-stone-400 hover:text-stone-900 transition-colors hover:bg-stone-50">
            Feed
          </Link>
          <Link href="/collisions" className="px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest text-stone-400 hover:text-stone-900 transition-colors hover:bg-stone-50">
            Collisions
          </Link>
          <div className="w-[1px] h-4 bg-stone-200 mx-2"></div>
          <Link href="/favorites" className="px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest text-indigo-500 hover:bg-indigo-50 transition-colors">
            The Lab
          </Link>
        </nav>
        {children}
      </body>
    </html>
  );
}
