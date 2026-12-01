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
      icon: <UserCheck className="w-5 h-5 text-indigo-600" />,
      desc: "Mark attendance with multi-angle classroom photos, review date-wise class records, and verify student rosters.",
      accent: "hover:border-indigo-400 group-hover:text-indigo-600",
    },
    {
      title: "HOD Portal",
      role: "Head of Department",
      href: "/hod",
      icon: <Shield className="w-5 h-5 text-violet-600" />,
      desc: "Manage departments, classes, subjects, faculty allocations, and student biometric facial registration.",
      accent: "hover:border-violet-400 group-hover:text-violet-600",
    },
    {
      title: "Student Portal",
      role: "Student",
      href: "/student",
      icon: <GraduationCap className="w-5 h-5 text-emerald-600" />,
      desc: "Check personal attendance percentages, view subject-wise attendance records, and track examination eligibility.",
      accent: "hover:border-emerald-400 group-hover:text-emerald-600",
    },
    {
      title: "Reports & Analytics",
      role: "Administration",
      href: "/reports",
      icon: <BarChart3 className="w-5 h-5 text-sky-600" />,
      desc: "View section attendance summaries, visual statistics graphs, defaulter rosters, and export reports.",
      accent: "hover:border-sky-400 group-hover:text-sky-600",
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-4 sm:py-8">
      {/* Sleek Hero Header */}
      <div className="text-center space-y-3">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 tracking-tight">
          Digital Attendance Management
        </h1>
        <p className="text-sm text-zinc-600 max-w-lg mx-auto">
          Role-based academic attendance tracking, automated facial recognition, and institutional ledgers.
        </p>
      </div>

      {/* Role Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {portals.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            className={`group p-6 rounded-2xl bg-white border border-zinc-200/90 hover:shadow-lg transition-all flex flex-col justify-between space-y-4 shadow-xs ${p.accent}`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-center shadow-xs">
                  {p.icon}
                </div>
                <span className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider font-semibold">
                  {p.role}
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold text-zinc-900 group-hover:text-indigo-600 transition">
                  {p.title}
                </h3>
                <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
                  {p.desc}
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-1.5 text-xs font-semibold text-indigo-600 group-hover:text-indigo-700 transition">
              <span>Open Portal</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
