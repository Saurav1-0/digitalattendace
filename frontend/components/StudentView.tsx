"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  AlertTriangle,
  CheckCircle,
  BookOpen,
  User,
  Loader2,
  Calendar,
  Clock,
  Printer,
  GraduationCap,
  Check,
  X,
  Filter,
} from "lucide-react";
import { fetchStudentReport, StudentReport, getMediaUrl } from "../lib/api";

export default function StudentView() {
  const [regNumber, setRegNumber] = useState<string>("");
  const [report, setReport] = useState<StudentReport | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filters for session history log
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>("ALL");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("ALL");

  const handleSearch = async (regToSearch?: string) => {
    const target = regToSearch || regNumber.trim();
    if (!target) return;

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("q", target);
      window.history.replaceState(null, "", url.toString());
    }

    setLoading(true);
    setError(null);
    try {
      const data = await fetchStudentReport(target);
      setReport(data);
      setSelectedSubjectFilter("ALL");
      setSelectedStatusFilter("ALL");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Student record not found in this college.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const urlQ = params.get("q") || params.get("reg");
      if (urlQ) {
        setRegNumber(urlQ);
        setLoading(true);
        fetchStudentReport(urlQ)
          .then((data) => {
            setReport(data);
            setSelectedSubjectFilter("ALL");
            setSelectedStatusFilter("ALL");
          })
          .catch((err) => {
            setError(err instanceof Error ? err.message : "Student record not found in this college.");
            setReport(null);
          })
          .finally(() => setLoading(false));
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Filtered session records
  const filteredSessions = useMemo(() => {
    if (!report || !report.recent_sessions) return [];
    return report.recent_sessions.filter((sess) => {
      const matchSubject =
        selectedSubjectFilter === "ALL" || sess.subject_code === selectedSubjectFilter;
      const matchStatus =
        selectedStatusFilter === "ALL" || sess.status === selectedStatusFilter;
      return matchSubject && matchStatus;
    });
  }, [report, selectedSubjectFilter, selectedStatusFilter]);

  // Classes needed to reach 75%
  const classesNeededFor75 = useMemo(() => {
    if (!report) return 0;
    const conducted = report.total_conducted || 0;
    const attended = report.total_attended || 0;
    if (conducted === 0 || report.overall_percentage >= 75) return 0;
    // (attended + x) / (conducted + x) >= 0.75 => x >= (0.75 * conducted - attended) / 0.25 = 3 * conducted - 4 * attended
    const needed = Math.ceil(3 * conducted - 4 * attended);
    return Math.max(1, needed);
  }, [report]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Search Header */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white border border-zinc-200 shadow-xs space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-indigo-600" />
            <span>Student Attendance</span>
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Check attendance percentage, individual subject records, and university exam eligibility.
          </p>
        </div>

        {/* Search Input */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Enter Registration Number or Roll Number (e.g. 23105129044 or 44)"
              value={regNumber}
              onChange={(e) => setRegNumber(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-xs placeholder:text-zinc-400 focus:outline-none focus:border-indigo-600 focus:bg-white transition"
            />
          </div>
          <button
            onClick={() => handleSearch()}
            disabled={loading}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer shadow-xs shadow-indigo-600/30"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Search Attendance</span>}
          </button>
        </div>
      </div>

      {/* Error View */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-600" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {/* Student Attendance Result */}
      {report && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Overview Profile Card */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-zinc-200 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              {report.photo_url ? (
                <img
                  src={getMediaUrl(report.photo_url)}
                  alt={report.full_name}
                  className="w-16 h-16 rounded-2xl object-cover border border-zinc-200 shadow-xs"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-extrabold text-xl shadow-2xs">
                  {report.full_name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-extrabold text-zinc-900">{report.full_name}</h3>
                  {report.roll_number && (
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200">
                      Roll: {report.roll_number}
                    </span>
                  )}
                  {report.registration_number && (
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                      Reg: {report.registration_number}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap text-xs text-zinc-500">
                  {report.section_name && <span>{report.section_name}</span>}
                  {report.department_name && (
                    <>
                      <span>&bull;</span>
                      <span>{report.department_name}</span>
                    </>
                  )}
                  {report.college_name && (
                    <>
                      <span>&bull;</span>
                      <span className="font-medium text-zinc-600">{report.college_name}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Overall Attendance Meter & Print Button */}
            <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                <div className="text-right">
                  <span className="text-[10px] text-zinc-500 uppercase font-semibold">Overall Attendance</span>
                  <div className="text-2xl font-extrabold text-zinc-900">
                    {report.overall_percentage.toFixed(1)}%
                  </div>
                </div>

                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm border-2 ${
                    report.overall_percentage >= 75
                      ? "border-emerald-500 text-emerald-600 bg-emerald-50"
                      : "border-rose-500 text-rose-600 bg-rose-50"
                  }`}
                >
                  {report.overall_percentage >= 75 ? (
                    <CheckCircle className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-rose-600" />
                  )}
                </div>
              </div>

              <button
                onClick={() => window.print()}
                className="hidden sm:flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold text-xs border border-zinc-200 transition cursor-pointer"
                title="Print or Export Attendance Statement"
              >
                <Printer className="w-4 h-4 text-zinc-600" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* Low Attendance Alert / Exam Eligibility Banner */}
          {report.overall_percentage < 75 ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600" />
                <div>
                  <div className="font-bold text-rose-900 text-sm">
                    Attendance Shortage Alert ({report.overall_percentage.toFixed(1)}%)
                  </div>
                  <p className="text-rose-700 mt-0.5">
                    Your attendance is currently below the mandatory 75% threshold required to appear in university examinations.
                  </p>
                </div>
              </div>
              {classesNeededFor75 > 0 && (
                <div className="text-right flex-shrink-0 bg-white/80 px-3 py-1.5 rounded-lg border border-rose-200">
                  <span className="text-[10px] text-zinc-500 block uppercase font-medium">To reach 75%</span>
                  <span className="text-xs font-bold text-rose-700 font-mono">
                    Attend next {classesNeededFor75} class{classesNeededFor75 > 1 ? "es" : ""}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-3">
              <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-600" />
              <div>
                <div className="font-bold text-emerald-900 text-sm">
                  Eligible for Semester Examinations ({report.overall_percentage.toFixed(1)}%)
                </div>
                <p className="text-emerald-700 mt-0.5">
                  Your overall attendance satisfies institutional examination standards (&ge; 75%). Keep up regular attendance.
                </p>
              </div>
            </div>
          )}

          {/* Quick KPI Stat Strip (All Subjects Combined) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
                Overall Total (Sum of All Subjects Combined)
              </span>
              <span className="text-[11px] text-zinc-500">
                Cumulative academic attendance
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-white border border-zinc-200 shadow-2xs">
                <span className="text-[10px] text-zinc-500 uppercase font-semibold">Total Classes</span>
                <div className="text-xl font-bold text-zinc-900 mt-0.5">
                  {report.total_conducted || 0}
                </div>
                <span className="text-[11px] text-zinc-500">Classes Conducted</span>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 shadow-2xs">
                <span className="text-[10px] text-emerald-700 uppercase font-semibold">Attended</span>
                <div className="text-xl font-bold text-emerald-700 mt-0.5">
                  {report.total_attended || 0}
                </div>
                <span className="text-[11px] text-emerald-600">Classes Attended</span>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 shadow-2xs">
                <span className="text-[10px] text-rose-700 uppercase font-semibold">Missed</span>
                <div className="text-xl font-bold text-rose-700 mt-0.5">
                  {(report.total_conducted || 0) - (report.total_attended || 0)}
                </div>
                <span className="text-[11px] text-rose-600">Classes Missed</span>
              </div>

              <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 shadow-2xs">
                <span className="text-[10px] text-indigo-700 uppercase font-semibold">Subjects</span>
                <div className="text-xl font-bold text-indigo-700 mt-0.5">
                  {report.subjects.length}
                </div>
                <span className="text-[11px] text-indigo-600">Enrolled Subjects</span>
              </div>
            </div>
          </div>

          {/* Subject-Wise Ledger Breakdown */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-600" />
                <span>Subject Attendance Breakdown</span>
              </h4>
              <span className="text-xs text-zinc-500">
                Click a subject card to filter session records
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {report.subjects.length === 0 ? (
                <div className="col-span-full p-8 text-center text-xs text-zinc-500 bg-white rounded-xl border border-zinc-200">
                  No attendance sessions recorded yet for this student.
                </div>
              ) : (
                report.subjects.map((sub) => {
                  const isLow = sub.attendance_percentage < 75;
                  const isSelected = selectedSubjectFilter === sub.subject_code;
                  return (
                    <div
                      key={sub.subject_code}
                      onClick={() =>
                        setSelectedSubjectFilter(isSelected ? "ALL" : sub.subject_code)
                      }
                      className={`p-4 rounded-xl border transition-all flex flex-col justify-between space-y-3 cursor-pointer shadow-2xs ${
                        isSelected
                          ? "bg-indigo-50/60 border-indigo-400 ring-2 ring-indigo-500/20"
                          : "bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-xs"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                            {sub.subject_code}
                          </span>
                          <span
                            className={`text-xs font-bold font-mono px-2 py-0.5 rounded ${
                              isLow
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {sub.attendance_percentage.toFixed(1)}%
                          </span>
                        </div>
                        <h5 className="text-sm font-bold text-zinc-900 leading-snug">
                          {sub.subject_name}
                        </h5>
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1.5 pt-1">
                        <div className="w-full h-2 rounded-full bg-zinc-100 overflow-hidden border border-zinc-200/60">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isLow ? "bg-rose-500" : "bg-emerald-500"
                            }`}
                            style={{ width: `${Math.min(100, sub.attendance_percentage)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-500">
                          <span>
                            Attended: <strong className="text-zinc-800">{sub.classes_attended}</strong> /{" "}
                            {sub.total_classes_conducted}
                          </span>
                          <span className={isLow ? "text-rose-700 font-bold" : "text-emerald-700 font-bold"}>
                            {isLow ? "Shortage" : "Safe"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Date-Wise Session History Log */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-zinc-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  <span>Date-Wise Attendance History Log</span>
                </h4>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Every class attendance instance recorded by faculty
                </p>
              </div>

              {/* Filter Controls */}
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {/* Subject Selector */}
                <select
                  value={selectedSubjectFilter}
                  onChange={(e) => setSelectedSubjectFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-50 border border-zinc-300 text-zinc-800 font-medium focus:outline-none focus:border-indigo-600 cursor-pointer"
                >
                  <option value="ALL">All Subjects</option>
                  {report.subjects.map((s) => (
                    <option key={s.subject_code} value={s.subject_code}>
                      {s.subject_code} - {s.subject_name}
                    </option>
                  ))}
                </select>

                {/* Status Selector */}
                <select
                  value={selectedStatusFilter}
                  onChange={(e) => setSelectedStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-50 border border-zinc-300 text-zinc-800 font-medium focus:outline-none focus:border-indigo-600 cursor-pointer"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PRESENT">Present Only</option>
                  <option value="ABSENT">Absent Only</option>
                </select>
              </div>
            </div>

            {/* Table of Sessions */}
            {filteredSessions.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-400 bg-zinc-50 rounded-xl border border-dashed border-zinc-200">
                No session records match the current filters.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-zinc-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 uppercase text-zinc-500 text-[10px] border-b border-zinc-200 font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Session / Slot</th>
                      <th className="py-2.5 px-3">Subject</th>
                      <th className="py-2.5 px-3">Faculty</th>
                      <th className="py-2.5 px-3 text-right">Attendance Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80">
                    {filteredSessions.map((sess) => {
                      const isPresent = sess.status === "PRESENT";
                      return (
                        <tr key={sess.session_id} className="hover:bg-zinc-50/80 transition">
                          <td className="py-2.5 px-3 font-mono font-medium text-zinc-900">
                            {sess.date}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-mono text-zinc-600 text-[11px] bg-zinc-100 px-2 py-0.5 rounded border border-zinc-200">
                              Lec #{sess.session_number} &bull; {sess.attendance_weight} Class{sess.attendance_weight > 1 ? "es" : ""}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-zinc-900">
                              {sess.subject_name}
                            </div>
                            <div className="text-[10px] font-mono text-indigo-700">
                              {sess.subject_code}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-zinc-600">
                            {sess.faculty_name}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                isPresent
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-300"
                                  : "bg-rose-50 text-rose-700 border border-rose-300"
                              }`}
                            >
                              {isPresent ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                              <span>{sess.status}</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
