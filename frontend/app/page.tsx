import React from "react";
import Link from "next/link";
import {
  UserCheck,
  Shield,
  GraduationCap,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  Cloud,
  ArrowRight,
  Layers,
} from "lucide-react";

export default function HomePage() {
  const portals = [
    {
      title: "Faculty Portal",
      role: "Faculty Access",
      href: "/faculty",
      icon: <UserCheck className="w-6 h-6 text-emerald-400" />,
      badge: "Take & Verify",
      badgeColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      description:
        "Manage attendance strictly for your assigned subjects. Upload classroom multi-angle photos, review AI detections, 1-click override student status, and confirm sessions.",
      actionText: "Launch Faculty Portal",
      accent: "hover:border-emerald-500/50",
    },
    {
      title: "HOD / Admin Portal",
      role: "Department Head",
      href: "/hod",
      icon: <Shield className="w-6 h-6 text-indigo-400" />,
      badge: "Curriculum & Faculty",
      badgeColor: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
      description:
        "Manage department subjects with scheme versioning, allocate faculty to subjects and class sections, enroll students with 1-4 reference face photos, and manage semester rollover.",
      actionText: "Open HOD Portal",
      accent: "hover:border-indigo-500/50",
    },
    {
      title: "Student Portal",
      role: "Student Access",
      href: "/student",
      icon: <GraduationCap className="w-6 h-6 text-amber-400" />,
      badge: "Personal Ledger",
      badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/20",
      description:
        "Students can search and view exclusively their own personal attendance ledger across all enrolled subjects, track attendance percentages, and receive low-attendance (<75%) shortage warnings.",
      actionText: "Check My Attendance",
      accent: "hover:border-amber-500/50",
    },
    {
      title: "Reports & Analytics",
      role: "College Administration",
      href: "/reports",
      icon: <BarChart3 className="w-6 h-6 text-sky-400" />,
      badge: "Class Ledgers",
      badgeColor: "bg-sky-500/10 text-sky-400 border-sky-500/20",
      description:
        "Export and review class section subject ledgers, track student eligibility, view aggregate attendance statistics, and generate audit-ready printable records.",
      actionText: "View Class Reports",
      accent: "hover:border-sky-500/50",
    },
  ];

  const highlights = [
    {
      icon: <Cpu className="w-5 h-5 text-emerald-400" />,
      title: "Advanced Facial Biometrics",
      desc: "High-accuracy multi-angle face detection and feature recognition tuned for lecture halls and laboratory environments.",
    },
    {
      icon: <Layers className="w-5 h-5 text-teal-400" />,
      title: "Section-Filtered Matching",
      desc: "Prunes face comparison to only students enrolled in the active section, preventing false-positive cross-section matching.",
    },
    {
      icon: <Cloud className="w-5 h-5 text-sky-400" />,
      title: "Encrypted Cloud Archiving",
      desc: "Classroom attendance session photos and student reference portraits stored securely with institutional backup.",
    },
    {
      icon: <Database className="w-5 h-5 text-indigo-400" />,
      title: "Integrated Academic Ledger",
      desc: "Centralized record system linking departments, curriculum schemes, faculty allocations, and verified attendance audits.",
    },
  ];

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-zinc-900/90 via-zinc-900/60 to-zinc-950 border border-zinc-800 p-8 sm:p-12 text-center space-y-6 shadow-2xl">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Intelligent Academic Vision Platform</span>
        </div>

        <div className="max-w-3xl mx-auto space-y-4">
          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
            Digital Attendance <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-300">System</span>
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto leading-relaxed">
            Multi-angle classroom face recognition with role-based access for Department Heads, Faculty Members, and Students.
          </p>
        </div>

        {/* Quick Role Badges */}
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/faculty"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition shadow-lg shadow-emerald-600/20"
          >
            <UserCheck className="w-4 h-4" />
            <span>Faculty Portal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/hod"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition border border-zinc-700"
          >
            <Shield className="w-4 h-4 text-indigo-400" />
            <span>HOD Portal</span>
          </Link>
          <Link
            href="/student"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition border border-zinc-700"
          >
            <GraduationCap className="w-4 h-4 text-amber-400" />
            <span>Student Portal</span>
          </Link>
          <Link
            href="/reports"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition border border-zinc-700"
          >
            <BarChart3 className="w-4 h-4 text-sky-400" />
            <span>Class Reports</span>
          </Link>
        </div>
      </section>

      {/* Role-Based Portals Grid */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Dedicated Role Portals</h2>
          <p className="text-xs text-zinc-400">
            Select your academic role to proceed with authorized features.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {portals.map((portal) => (
            <div
              key={portal.title}
              className={`p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 flex flex-col justify-between transition-all duration-200 ${portal.accent}`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-xl bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center">
                    {portal.icon}
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${portal.badgeColor}`}
                  >
                    {portal.badge}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] uppercase tracking-wider font-mono text-zinc-500">
                    {portal.role}
                  </span>
                  <h3 className="text-lg font-bold text-white">{portal.title}</h3>
                  <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                    {portal.description}
                  </p>
                </div>
              </div>

              <div className="pt-6">
                <Link
                  href={portal.href}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition group"
                >
                  <span>{portal.actionText}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture & Capabilities */}
      <section className="p-8 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-white">System Capabilities &amp; Architecture</h2>
          <p className="text-xs text-zinc-400">
            Built for enterprise-grade scalability, accuracy under varying illumination, and strict privacy controls.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {highlights.map((h, i) => (
            <div key={i} className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-2">
              <div className="p-2 rounded-lg bg-zinc-900 w-fit">{h.icon}</div>
              <h4 className="text-xs font-bold text-white">{h.title}</h4>
              <p className="text-[11px] text-zinc-400 leading-normal">{h.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
