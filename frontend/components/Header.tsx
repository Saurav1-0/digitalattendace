"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, UserCheck, Shield, GraduationCap, BarChart3, Database } from "lucide-react";

export default function Header() {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Home", icon: <Home className="w-4 h-4" /> },
    { href: "/faculty", label: "Faculty", icon: <UserCheck className="w-4 h-4" /> },
    { href: "/hod", label: "HOD / Admin", icon: <Shield className="w-4 h-4" /> },
    { href: "/student", label: "Student", icon: <GraduationCap className="w-4 h-4" /> },
    { href: "/reports", label: "Reports", icon: <BarChart3 className="w-4 h-4" /> },
  ];

  return (
    <header className="border-b border-zinc-800 bg-zinc-900/90 backdrop-blur sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-white font-black tracking-wider text-sm shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
            DA
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-white tracking-tight group-hover:text-emerald-400 transition-colors">
                Digital Attendance
              </h1>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                AI Vision
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">Classroom Multi-Angle Face Recognition</p>
          </div>
        </Link>

        {/* Cloud Status Pill */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-800/60 border border-zinc-700/60 text-xs text-zinc-300">
          <Database className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
          <span>Neon PostgreSQL</span>
          <span className="text-zinc-600">&bull;</span>
          <span className="text-emerald-400 font-medium">Firebase Storage Live</span>
        </div>

        {/* Role Navigation */}
        <nav className="flex items-center gap-1 bg-zinc-800/80 p-1 rounded-xl border border-zinc-700/60 text-xs sm:text-sm">
          {navItems.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname?.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all ${
                  isActive
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
