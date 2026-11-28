"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  BarChart3,
  Users,
  Download,
  Loader2,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  FileSpreadsheet,
  Printer,
  ChevronRight,
  X,
  BookOpen,
  GraduationCap,
  Search,
} from "lucide-react";
import {
  fetchColleges,
  fetchClassSections,
  fetchSectionOverviewReport,
  College,
  ClassSection,
  SectionOverviewReport,
  StudentOverviewStat,
} from "../lib/api";

export default function ReportsView() {
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState<string>("");
  const [sections, setSections] = useState<ClassSection[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string>("");

  const [report, setReport] = useState<SectionOverviewReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Active Tab: overview, defaulters, subjects, roster
  const [activeReportTab, setActiveReportTab] = useState<"overview" | "defaulters" | "roster">("overview");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Right Slide-over Drawer for student details
  const [drawerStudent, setDrawerStudent] = useState<StudentOverviewStat | null>(null);

  // 1. Load colleges on mount
  useEffect(() => {
    fetchColleges()
      .then((data) => {
        setColleges(data);
        if (data.length > 0) {
          setSelectedCollegeId(data[0].id);
        }
      })
      .catch((err) => {
        setError("Failed to load colleges");
      });
  }, []);

  // 2. Load sections when college changes
  useEffect(() => {
    if (!selectedCollegeId) return;
    fetchClassSections(selectedCollegeId)
      .then((data) => {
        setSections(data);
        if (data.length > 0) {
          setSelectedSectionId(data[0].id);
        } else {
          setSelectedSectionId("");
          setReport(null);
          setLoading(false);
        }
      })
      .catch(() => {
        setSections([]);
        setSelectedSectionId("");
        setReport(null);
        setLoading(false);
      });
  }, [selectedCollegeId]);

  // 3. Load section overview report
  useEffect(() => {
    if (!selectedSectionId) return;
    setLoading(true);
    setError(null);
    fetchSectionOverviewReport(selectedSectionId)
      .then((data) => {
        setReport(data);
      })
      .catch((err) => {
        setError(err.message || "Failed to load report for this section.");
        setReport(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [selectedSectionId]);

  // Filtered students roster
  const filteredStudents = useMemo(() => {
    if (!report) return [];
    let list = report.students;
    if (activeReportTab === "defaulters") {
      list = list.filter((s) => s.is_defaulter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (s) =>
          s.full_name.toLowerCase().includes(q) ||
          (s.roll_number && s.roll_number.toLowerCase().includes(q)) ||
          (s.registration_number && s.registration_number.toLowerCase().includes(q))
      );
    }
    return list;
  }, [report, activeReportTab, searchQuery]);

  // Export CSV
  const handleExportCSV = () => {
    if (!report) return;
    const headers = [
      "Roll Number",
      "Registration Number",
      "Student Name",
      "Attended Hours",
      "Total Conducted",
      "Attendance %",
      "Eligibility Status",
    ];
    const rows = report.students.map((s) => [
      s.roll_number || "",
      s.registration_number || "",
      `"${s.full_name}"`,
      s.total_attended,
      s.total_conducted,
      `${s.overall_percentage}%`,
      s.is_defaulter ? "SHORTAGE (<75%)" : "ELIGIBLE",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Attendance_Report_${report.section_name.replace(/\s+/g, "_")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Filter & Action Bar */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white border border-zinc-200 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-extrabold text-zinc-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-indigo-600" />
              <span>Section Attendance Analytics & Ledgers</span>
            </h2>
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">
            Institutional statistics, visual graphs, university exam eligibility & shortage audit
          </p>
        </div>

        {/* Filters and Export */}
        <div className="flex items-center gap-2.5 flex-wrap w-full md:w-auto">
          {/* Section Selector */}
          <select
            value={selectedSectionId}
            onChange={(e) => setSelectedSectionId(e.target.value)}
            disabled={sections.length === 0}
            className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-300 text-zinc-800 text-xs font-semibold focus:outline-none focus:border-indigo-600 cursor-pointer shadow-2xs"
          >
            {sections.length === 0 ? (
              <option value="">No Sections Available</option>
            ) : (
              sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  Sem {sec.semester} - {sec.section_name}
                </option>
              ))
            )}
          </select>

          {/* Action Buttons */}
          <button
            onClick={handleExportCSV}
            disabled={!report}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-semibold border border-zinc-200 transition cursor-pointer shadow-2xs disabled:opacity-50"
            title="Download CSV Spreadsheet"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => window.print()}
            disabled={!report}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-semibold border border-zinc-200 transition cursor-pointer shadow-2xs disabled:opacity-50"
            title="Print Attendance Ledger"
          >
            <Printer className="w-3.5 h-3.5 text-zinc-600" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="p-16 text-center text-zinc-500 text-xs flex items-center justify-center gap-2 bg-white rounded-2xl border border-zinc-200 shadow-xs">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          <span>Generating section analytics & ledger...</span>
        </div>
      )}

      {/* Error / Empty State */}
      {!loading && (!report || error) && (
        <div className="p-12 text-center text-zinc-500 text-xs bg-white rounded-2xl border border-zinc-200 shadow-xs space-y-2 max-w-xl mx-auto">
          <BarChart3 className="w-8 h-8 text-zinc-400 mx-auto" />
          <h3 className="text-sm font-bold text-zinc-900">No Attendance Reports Available</h3>
          <p className="text-zinc-500">
            {error || "Record attendance sessions in the Faculty Portal to generate section ledgers."}
          </p>
        </div>
      )}

      {/* Main Report View */}
      {!loading && report && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Section Info Banner */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-indigo-50/60 border border-indigo-200/80 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-indigo-900 text-sm">
                {report.section_name}
              </span>
              <span className="text-indigo-400">&bull;</span>
              <span className="text-indigo-700 font-medium">{report.department_name}</span>
              <span className="text-indigo-400">&bull;</span>
              <span className="text-zinc-600 font-medium">{report.college_name}</span>
            </div>
            <span className="font-mono text-indigo-700 font-semibold bg-white px-2.5 py-1 rounded-lg border border-indigo-200 shadow-2xs">
              {report.total_students} Students Enrolled
            </span>
          </div>

          {/* KPI Cards Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="p-4 rounded-xl bg-white border border-zinc-200 shadow-xs">
              <span className="text-[10px] text-zinc-500 uppercase font-semibold">Total Students</span>
              <div className="text-2xl font-extrabold text-zinc-900 mt-1">{report.total_students}</div>
              <span className="text-[11px] text-zinc-400">Enrolled roster</span>
            </div>

            <div className="p-4 rounded-xl bg-white border border-zinc-200 shadow-xs">
              <span className="text-[10px] text-zinc-500 uppercase font-semibold">Sessions Conducted</span>
              <div className="text-2xl font-extrabold text-zinc-900 mt-1">{report.total_sessions_conducted}</div>
              <span className="text-[11px] text-zinc-400">Verified classes</span>
            </div>

            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 shadow-xs">
              <span className="text-[10px] text-indigo-700 uppercase font-semibold">Section Average</span>
              <div className="text-2xl font-extrabold text-indigo-700 mt-1">
                {report.overall_attendance_average.toFixed(1)}%
              </div>
              <span className="text-[11px] text-indigo-600">Mean attendance</span>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 shadow-xs">
              <span className="text-[10px] text-emerald-700 uppercase font-semibold">Eligible (&ge; 75%)</span>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">{report.eligible_count}</div>
              <span className="text-[11px] text-emerald-600">Exam ready</span>
            </div>

            <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 shadow-xs">
              <span className="text-[10px] text-rose-700 uppercase font-semibold">Defaulters (&lt; 75%)</span>
              <div className="text-2xl font-extrabold text-rose-700 mt-1">{report.defaulter_count}</div>
              <span className="text-[11px] text-rose-600">Shortage alert</span>
            </div>
          </div>

          {/* VISUAL GRAPHS & CHARTS SECTION */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Chart 1: Attendance Distribution */}
            <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-indigo-600" />
                    <span>Attendance Distribution</span>
                  </h4>
                  <p className="text-[11px] text-zinc-500">Student count across attendance tiers</p>
                </div>
              </div>

              {/* Distribution Horizontal Bars */}
              <div className="space-y-3 pt-2">
                {/* Distinction: >= 85% */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-800 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                      &ge; 85% (Distinction / High)
                    </span>
                    <span className="font-mono font-bold text-zinc-900">
                      {report.distribution.gte_85} students (
                      {report.total_students > 0
                        ? ((report.distribution.gte_85 / report.total_students) * 100).toFixed(0)
                        : 0}
                      %)
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-zinc-100 overflow-hidden border border-zinc-200/60">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{
                        width: `${
                          report.total_students > 0
                            ? (report.distribution.gte_85 / report.total_students) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                {/* Normal Eligible: 75% - 84% */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-800 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" />
                      75% - 84% (Eligible)
                    </span>
                    <span className="font-mono font-bold text-zinc-900">
                      {report.distribution.gte_75_lt_85} students (
                      {report.total_students > 0
                        ? ((report.distribution.gte_75_lt_85 / report.total_students) * 100).toFixed(0)
                        : 0}
                      %)
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-zinc-100 overflow-hidden border border-zinc-200/60">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                      style={{
                        width: `${
                          report.total_students > 0
                            ? (report.distribution.gte_75_lt_85 / report.total_students) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                {/* Moderate Shortage: 60% - 74% */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-800 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                      60% - 74% (Borderline Shortage)
                    </span>
                    <span className="font-mono font-bold text-zinc-900">
                      {report.distribution.gte_60_lt_75} students (
                      {report.total_students > 0
                        ? ((report.distribution.gte_60_lt_75 / report.total_students) * 100).toFixed(0)
                        : 0}
                      %)
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-zinc-100 overflow-hidden border border-zinc-200/60">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-500"
                      style={{
                        width: `${
                          report.total_students > 0
                            ? (report.distribution.gte_60_lt_75 / report.total_students) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                {/* Severe Shortage: < 60% */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-800 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                      &lt; 60% (Critical Defaulters)
                    </span>
                    <span className="font-mono font-bold text-zinc-900">
                      {report.distribution.lt_60} students (
                      {report.total_students > 0
                        ? ((report.distribution.lt_60 / report.total_students) * 100).toFixed(0)
                        : 0}
                      %)
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-zinc-100 overflow-hidden border border-zinc-200/60">
                    <div
                      className="h-full rounded-full bg-rose-500 transition-all duration-500"
                      style={{
                        width: `${
                          report.total_students > 0
                            ? (report.distribution.lt_60 / report.total_students) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Chart 2: Subject-Wise Attendance Comparison */}
            <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-xs space-y-4">
              <div>
                <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600" />
                  <span>Subject Performance Comparison</span>
                </h4>
                <p className="text-[11px] text-zinc-500">Average student attendance across subjects</p>
              </div>

              {report.subjects.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-400 bg-zinc-50 rounded-xl">
                  No subject records found.
                </div>
              ) : (
                <div className="space-y-3 pt-2">
                  {report.subjects.map((sub) => {
                    const isLow = sub.average_attendance < 75;
                    return (
                      <div key={sub.subject_id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-zinc-800 truncate max-w-[240px]">
                            {sub.subject_name}{" "}
                            <span className="text-[10px] font-mono text-zinc-500">
                              ({sub.subject_code})
                            </span>
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-zinc-500">
                              {sub.total_sessions} sessions
                            </span>
                            <span
                              className={`font-mono font-bold ${
                                isLow ? "text-rose-700" : "text-emerald-700"
                              }`}
                            >
                              {sub.average_attendance.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-zinc-100 overflow-hidden border border-zinc-200/60">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isLow ? "bg-rose-500" : "bg-indigo-600"
                            }`}
                            style={{ width: `${Math.min(100, sub.average_attendance)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Navigation Sub-Tabs & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-200 pb-3">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setActiveReportTab("overview")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeReportTab === "overview"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-zinc-100 text-zinc-600 hover:text-zinc-900"
                }`}
              >
                All Students ({report.total_students})
              </button>
              <button
                onClick={() => setActiveReportTab("defaulters")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  activeReportTab === "defaulters"
                    ? "bg-rose-600 text-white shadow-xs"
                    : "bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200"
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Defaulters List ({report.defaulter_count})</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                placeholder="Search name or roll..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs placeholder:text-zinc-400 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          {/* Roster & Defaulters Table */}
          <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <span>
                  {activeReportTab === "defaulters"
                    ? "Defaulters Roster (< 75% Attendance)"
                    : "Complete Section Ledger Roster"}
                </span>
              </h3>
              <span className="text-xs text-zinc-500 font-medium">
                {filteredStudents.length} of {report.total_students} students
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 uppercase text-zinc-500 text-[10px] border-b border-zinc-200 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Roll Number</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Registration ID</th>
                    <th className="py-2.5 px-3">Attended / Conducted</th>
                    <th className="py-2.5 px-3">Attendance %</th>
                    <th className="py-2.5 px-3">Examination Status</th>
                    <th className="py-2.5 px-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-zinc-400">
                        No students found matching current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((st) => {
                      const isShortage = st.is_defaulter;
                      return (
                        <tr
                          key={st.student_id}
                          onClick={() => setDrawerStudent(st)}
                          className="hover:bg-zinc-50/80 transition cursor-pointer group"
                        >
                          <td className="py-2.5 px-3 font-mono font-bold text-zinc-900">
                            {st.roll_number || "—"}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-zinc-900 group-hover:text-indigo-600 transition">
                            {st.full_name}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-zinc-500">
                            {st.registration_number || "—"}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-zinc-700">
                            {st.total_attended} / {st.total_conducted} hrs
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`font-mono font-bold text-xs ${
                                isShortage ? "text-rose-700" : "text-emerald-700"
                              }`}
                            >
                              {st.overall_percentage.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                isShortage
                                  ? "bg-rose-50 text-rose-700 border border-rose-300"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-300"
                              }`}
                            >
                              {isShortage ? (
                                <AlertTriangle className="w-3 h-3 text-rose-600" />
                              ) : (
                                <CheckCircle className="w-3 h-3 text-emerald-600" />
                              )}
                              <span>{isShortage ? "Shortage" : "Eligible"}</span>
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span className="text-indigo-600 group-hover:text-indigo-800 text-xs font-semibold inline-flex items-center gap-1">
                              <span>Inspect</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* STUDENT DETAILS RIGHT SLIDE-OVER DRAWER */}
      {drawerStudent && report && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
          onClick={() => setDrawerStudent(null)}
        >
          <div
            className="w-full max-w-xl h-full bg-white border-l border-zinc-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="p-5 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-extrabold text-base">
                  {drawerStudent.full_name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-zinc-900">
                    {drawerStudent.full_name}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-zinc-500 font-mono">
                    <span>Roll: {drawerStudent.roll_number || "—"}</span>
                    <span>&bull;</span>
                    <span>Reg: {drawerStudent.registration_number || "—"}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setDrawerStudent(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200 transition cursor-pointer"
                title="Close Drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Overall Attendance Summary in Drawer */}
            <div className="p-4 border-b border-zinc-200 bg-white flex items-center justify-between">
              <div>
                <span className="text-[10px] text-zinc-500 uppercase font-semibold">
                  Overall Section Attendance
                </span>
                <div className="text-2xl font-extrabold text-zinc-900 mt-0.5">
                  {drawerStudent.overall_percentage.toFixed(1)}%
                </div>
                <span className="text-xs text-zinc-500 font-mono">
                  {drawerStudent.total_attended} of {drawerStudent.total_conducted} conducted hours
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                  drawerStudent.is_defaulter
                    ? "bg-rose-50 text-rose-700 border border-rose-300"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-300"
                }`}
              >
                {drawerStudent.is_defaulter ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                ) : (
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                )}
                <span>{drawerStudent.is_defaulter ? "Exam Shortage" : "Exam Eligible"}</span>
              </span>
            </div>

            {/* Subject Breakdown in Drawer */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Subject Attendance Matrix
              </h4>

              <div className="space-y-3">
                {report.subjects.map((sub) => {
                  const studentPct = drawerStudent.subject_percentages[String(sub.subject_id)] || 0;
                  const isLow = studentPct < 75;
                  return (
                    <div
                      key={sub.subject_id}
                      className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50/50 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold text-zinc-900">{sub.subject_name}</div>
                          <div className="text-[10px] font-mono text-indigo-700">
                            {sub.subject_code} &bull; Faculty: {sub.faculty_name}
                          </div>
                        </div>
                        <span
                          className={`font-mono font-bold text-xs px-2 py-0.5 rounded ${
                            isLow
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {studentPct.toFixed(1)}%
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-zinc-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isLow ? "bg-rose-500" : "bg-emerald-500"}`}
                          style={{ width: `${Math.min(100, studentPct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between">
              <a
                href={`/student?q=${drawerStudent.registration_number || drawerStudent.roll_number}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
              >
                <span>View Full Student Ledger</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </a>

              <button
                onClick={() => setDrawerStudent(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 hover:text-zinc-900 bg-white border border-zinc-200 shadow-2xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
