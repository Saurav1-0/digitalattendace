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
    <header className="border-b border-white/[0.08] bg-[#09090b]/85 backdrop-blur-xl sticky top-0 z-50 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white shadow-md shadow-indigo-600/20 group-hover:scale-105 transition-transform">
            <CheckSquare className="w-4 h-4 stroke-[2.5]" />
          </div>
          <span className="text-sm sm:text-base font-bold text-white tracking-tight group-hover:text-indigo-300 transition-colors">
            Digital Attendance
          </span>
        </Link>

        {/* Role Navigation */}
        <nav className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/[0.06] text-xs">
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
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30 font-semibold"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.06]"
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
