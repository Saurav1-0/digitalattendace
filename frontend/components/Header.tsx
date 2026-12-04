"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, UserCheck, Shield, GraduationCap, BarChart3, CheckSquare } from "lucide-react";

export default function Header() {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Home", icon: <Home className="w-3.5 h-3.5" /> },
    { href: "/faculty", label: "Faculty", icon: <UserCheck className="w-3.5 h-3.5" /> },
    { href: "/hod", label: "HOD / Admin", icon: <Shield className="w-3.5 h-3.5" /> },
    { href: "/student", label: "Student", icon: <GraduationCap className="w-3.5 h-3.5" /> },
    { href: "/reports", label: "Reports", icon: <BarChart3 className="w-3.5 h-3.5" /> },
  ];

  return (
    <header className="border-b border-zinc-200 bg-white/95 backdrop-blur-xl sticky top-0 z-40 transition-colors shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm shadow-indigo-600/30 group-hover:scale-105 transition-transform">
            <CheckSquare className="w-4 h-4 stroke-[2.5]" />
          </div>
          <span className="text-sm sm:text-base font-bold text-zinc-900 tracking-tight group-hover:text-indigo-600 transition-colors">
            Digital Attendance
          </span>
        </Link>

        {/* Role Navigation */}
        <nav className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl border border-zinc-200/80 text-xs">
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
                    ? "bg-white text-indigo-700 shadow-xs font-bold border border-zinc-200/60"
                    : "text-zinc-600 hover:text-zinc-950 hover:bg-white/60"
                }`}
              >
                {item.icon}
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
