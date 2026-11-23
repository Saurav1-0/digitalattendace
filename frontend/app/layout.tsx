import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Header from "../components/Header";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Digital Attendance - AI Classroom Attendance System",
  description: "Automated AI-powered Face Recognition Digital Attendance System using YuNet and SFace",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-950 text-zinc-100 font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
        <Header />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
        <footer className="border-t border-zinc-800/80 py-6 bg-zinc-950 text-center text-xs text-zinc-500">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-zinc-300">Digital Attendance System</span>
              <span>&bull;</span>
              <span>YuNet + SFace Section Face Recognition</span>
            </div>
            <div className="flex items-center gap-2 text-zinc-500">
              <span>Neon PostgreSQL</span>
              <span>&bull;</span>
              <span>Firebase Cloud Storage</span>
              <span>&bull;</span>
              <span>Next.js 16 + React 19</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
