"use client";

import React, { useState, useEffect } from "react";
import { BarChart3, Users, Download, Loader2 } from "lucide-react";
import { fetchClassSubjectReport, ClassSubjectReport, API_BASE } from "../lib/api";

export default function ReportsView() {
  const [report, setReport] = useState<ClassSubjectReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    async function init() {
      try {
        const res = await fetch(`${API_BASE}/academic/colleges`);
        const colleges = await res.json();
        if (colleges.length > 0) {
          const secRes = await fetch(
            `${API_BASE}/academic/class-sections?college_id=${colleges[0].id}`
          );
          const sections = await secRes.json();
          if (sections.length > 0) {
            const targetSecId = sections[0].id;
            const rep = await fetchClassSubjectReport(targetSecId, 1);
            if (isMounted) {
              setReport(rep);
            }
          }
        }
      } catch {
        // Empty state
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    init();
    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="p-16 text-center text-zinc-400 text-xs flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
        <span>Loading attendance ledger...</span>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="p-12 text-center text-zinc-400 text-xs bg-zinc-900/40 rounded-2xl border border-white/[0.08] space-y-2 max-w-xl mx-auto my-8">
        <BarChart3 className="w-8 h-8 text-zinc-500 mx-auto" />
        <h3 className="text-sm font-semibold text-white">No Class Reports Available</h3>
        <p className="text-zinc-500">Record attendance sessions in the Faculty Portal to generate section ledgers.</p>
      </div>
    );
  }

  const students = report.students || [];
  const totalStudents = students.length;
  const eligibleCount = students.filter((s) => s.attendance_percentage >= 75).length;
  const shortageCount = totalStudents - eligibleCount;
  const averagePct =
    totalStudents > 0
      ? (students.reduce((acc, s) => acc + s.attendance_percentage, 0) / totalStudents).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="p-5 rounded-2xl bg-zinc-900/60 border border-white/[0.08] flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-sky-400" />
              <span>Section Attendance Ledger</span>
            </h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20 font-medium font-mono">
              {report.subject_code} &bull; {report.subject_name}
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            Class Section: {report.class_section_id}
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white text-xs font-semibold transition border border-white/[0.08] cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export / Print</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-zinc-900/60 border border-white/[0.08]">
          <span className="text-[10px] text-zinc-400 uppercase font-medium">Total Sessions</span>
          <div className="text-2xl font-bold text-white mt-1">{report?.total_sessions || 0}</div>
          <span className="text-[11px] text-zinc-500">Conducted</span>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/60 border border-white/[0.08]">
          <span className="text-[10px] text-zinc-400 uppercase font-medium">Class Average</span>
          <div className="text-2xl font-bold text-sky-400 mt-1">{averagePct}%</div>
          <span className="text-[11px] text-zinc-500">Attendance</span>
        </div>

        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
          <span className="text-[10px] text-emerald-400 uppercase font-medium">Eligible (&ge; 75%)</span>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{eligibleCount}</div>
          <span className="text-[11px] text-emerald-500">Exam ready</span>
        </div>

        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20">
          <span className="text-[10px] text-rose-400 uppercase font-medium">Shortage (&lt; 75%)</span>
          <div className="text-2xl font-bold text-rose-400 mt-1">{shortageCount}</div>
          <span className="text-[11px] text-rose-400">Needs attention</span>
        </div>
      </div>

      {/* Roster Table */}
      <div className="p-5 rounded-2xl bg-zinc-900/60 border border-white/[0.08] space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-400" />
            <span>Student Attendance Ledger</span>
          </h3>
          <span className="text-xs text-zinc-400 font-mono">{students.length} students</span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.03] uppercase text-zinc-400 text-[10px] border-b border-white/[0.06]">
              <tr>
                <th className="py-2.5 px-3">Roll Number</th>
                <th className="py-2.5 px-3">Student Name</th>
                <th className="py-2.5 px-3">Registration ID</th>
                <th className="py-2.5 px-3">Attended / Total</th>
                <th className="py-2.5 px-3">Percentage</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {students.map((st) => {
                const isShortage = st.attendance_percentage < 75;
                return (
                  <tr key={st.student_id} className="hover:bg-white/[0.02] transition">
                    <td className="py-2.5 px-3 font-mono font-medium text-white">{st.roll_number || "—"}</td>
                    <td className="py-2.5 px-3 text-zinc-200">{st.full_name}</td>
                    <td className="py-2.5 px-3 font-mono text-zinc-400">{st.registration_number || "—"}</td>
                    <td className="py-2.5 px-3 text-zinc-300">
                      <span className="font-bold text-white">{st.classes_attended}</span> /{" "}
                      {st.total_classes_conducted}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      <span className={isShortage ? "text-rose-400 font-bold" : "text-emerald-400 font-bold"}>
                        {st.attendance_percentage.toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${
                          isShortage
                            ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                            : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                        }`}
                      >
                        {isShortage ? "Shortage" : "Eligible"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
