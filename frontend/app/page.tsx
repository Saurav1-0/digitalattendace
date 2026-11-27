import React from "react";
import Link from "next/link";
import {
  UserCheck,
  Shield,
  GraduationCap,
  BarChart3,
  ArrowRight,
} from "lucide-react";

export default function HomePage() {
  const portals = [
    {
      title: "Faculty Portal",
      role: "Faculty",
      href: "/faculty",
      icon: <UserCheck className="w-5 h-5 text-indigo-400" />,
      desc: "Mark attendance, review date-wise class records, and verify student rosters.",
      accent: "hover:border-indigo-500/50 group-hover:text-indigo-400",
    },
    {
      title: "HOD Portal",
      role: "Head of Department",
      href: "/hod",
      icon: <Shield className="w-5 h-5 text-violet-400" />,
      desc: "Manage departments, classes, subjects, faculty allocations, and students.",
      accent: "hover:border-violet-500/50 group-hover:text-violet-400",
    },
    {
      title: "Student Portal",
      role: "Student",
      href: "/student",
      icon: <GraduationCap className="w-5 h-5 text-emerald-400" />,
      desc: "Check personal attendance percentages, subject records, and shortage alerts.",
      accent: "hover:border-emerald-500/50 group-hover:text-emerald-400",
    },
    {
      title: "Reports & Ledgers",
      role: "Administration",
      href: "/reports",
      icon: <BarChart3 className="w-5 h-5 text-sky-400" />,
      desc: "View section attendance summaries, audit logs, and export reports.",
      accent: "hover:border-sky-500/50 group-hover:text-sky-400",
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-4 sm:py-8">
      {/* Sleek Hero Header */}
      <div className="text-center space-y-3">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          Digital Attendance
        </h1>
        <p className="text-sm text-zinc-400 max-w-lg mx-auto">
          Role-based academic attendance tracking and verification.
        </p>
      </div>

      {/* Role Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {portals.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            className={`group p-6 rounded-2xl bg-zinc-900/60 border border-white/[0.08] hover:bg-zinc-900/90 transition-all flex flex-col justify-between space-y-4 shadow-sm ${p.accent}`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center">
                  {p.icon}
                </div>
                <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider">
                  {p.role}
                </span>
              </div>

              <div>
                <h3 className="text-base font-semibold text-white group-hover:text-white transition">
                  {p.title}
                </h3>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  {p.desc}
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-1.5 text-xs font-medium text-zinc-400 group-hover:text-white transition">
              <span>Open Portal</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
