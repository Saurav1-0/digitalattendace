"use client";

import React, { useState, useEffect } from "react";
import { Search, AlertTriangle, CheckCircle, BookOpen, User, Loader2 } from "lucide-react";
import { fetchStudentReport, StudentReport } from "../lib/api";

export default function StudentView() {
  const [regNumber, setRegNumber] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      return params.get("q") || params.get("reg") || "23105129044";
    }
    return "23105129044";
  });
  const [report, setReport] = useState<StudentReport | null>(null);
  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get("q") || params.get("reg"));
    }
    return false;
  });
  const [error, setError] = useState<string | null>(null);

  const sampleStudents = [
    { reg: "23105129044", name: "Student 23105129044" },
    { reg: "23105129059", name: "Student 23105129059" },
    { reg: "23105129089", name: "Student 23105129089" },
    { reg: "23105129023", name: "Student 23105129023" },
    { reg: "alok", name: "Alok Kumar" },
  ];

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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Student record not found in this college.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlQ = params.get("q") || params.get("reg");
      if (urlQ) {
        fetchStudentReport(urlQ)
          .then((data) => setReport(data))
          .catch((err) => {
            setError(err instanceof Error ? err.message : "Student record not found in this college.");
            setReport(null);
          })
          .finally(() => setLoading(false));
      }
    }
  }, []);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Search Header */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <User className="w-5 h-5 text-emerald-400" />
            <span>Student Attendance Portal</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            View your real-time attendance percentage across all enrolled subjects and semesters.
          </p>
        </div>

        {/* Search Input */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Enter Registration / Roll Number (e.g. 23105129044)"
              value={regNumber}
              onChange={(e) => setRegNumber(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-white text-xs placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            onClick={() => handleSearch()}
            disabled={loading}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer shadow-md shadow-emerald-600/10"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Check Ledger</span>}
          </button>
        </div>

        {/* Quick Click Badges */}
        <div className="flex items-center gap-2 flex-wrap pt-1">
          <span className="text-[11px] text-zinc-500">Quick Test:</span>
          {sampleStudents.map((s) => (
            <button
              key={s.reg}
              onClick={() => {
                setRegNumber(s.reg);
                handleSearch(s.reg);
              }}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-mono transition border border-zinc-700/60 cursor-pointer"
            >
              {s.reg} ({s.name.split(" ")[0]})
            </button>
          ))}
        </div>
      </div>

      {/* Error View */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Student Attendance Result */}
      {report && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Overview Profile Card */}
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xl font-bold text-white">{report.full_name}</h3>
                {report.roll_number && (
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                    Roll: {report.roll_number}
                  </span>
                )}
              </div>
              {report.registration_number && (
                <p className="text-xs text-zinc-400">
                  Registration ID: <span className="font-mono text-zinc-300">{report.registration_number}</span>
                </p>
              )}
            </div>

            {/* Overall Attendance Meter */}
            <div className="flex items-center gap-4 p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80">
              <div className="text-right">
                <span className="text-[11px] text-zinc-400 uppercase font-medium">Overall Aggregate</span>
                <div className="text-2xl font-bold text-white">
                  {report.overall_percentage.toFixed(1)}%
                </div>
              </div>

              <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm border-2 border-emerald-500 text-emerald-400 bg-emerald-500/10">
                {report.overall_percentage >= 75 ? (
                  <CheckCircle className="w-6 h-6 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-6 h-6 text-rose-400" />
                )}
              </div>
            </div>
          </div>

          {/* Low Attendance Alert Banner (< 75%) */}
          {report.overall_percentage < 75 ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-400" />
              <div>
                <span className="font-bold">Low Attendance Warning: </span>
                Your overall attendance is currently {report.overall_percentage.toFixed(1)}%, which is below the
                required 75% college exam eligibility criterion. Please meet your department HOD.
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-3">
              <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-400" />
              <div>
                <span className="font-bold">Good Standing: </span>
                Your attendance is above 75%. You meet the university criteria for the semester examinations.
              </div>
            </div>
          )}

          {/* Subject-Wise Ledger Breakdown */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>Subject-wise Breakdown</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.subjects.length === 0 ? (
                <div className="col-span-2 p-8 text-center text-xs text-zinc-500 bg-zinc-900 rounded-xl border border-zinc-800">
                  No attendance sessions recorded yet for this student.
                </div>
              ) : (
                report.subjects.map((sub) => {
                  const isLow = sub.attendance_percentage < 75;
                  return (
                    <div
                      key={sub.subject_code}
                      className="p-5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition flex flex-col justify-between space-y-4"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                            {sub.subject_code}
                          </span>
                          <span
                            className={`text-xs font-bold font-mono ${
                              isLow ? "text-rose-400" : "text-emerald-400"
                            }`}
                          >
                            {sub.attendance_percentage.toFixed(1)}%
                          </span>
                        </div>
                        <h5 className="text-sm font-semibold text-white">{sub.subject_name}</h5>
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1.5">
                        <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isLow ? "bg-rose-500" : "bg-emerald-500"
                            }`}
                            style={{ width: `${Math.min(100, sub.attendance_percentage)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-500">
                          <span>
                            Attended: <strong className="text-zinc-300">{sub.classes_attended}</strong> /{" "}
                            {sub.total_classes_conducted}
                          </span>
                          <span className={isLow ? "text-rose-400 font-medium" : "text-emerald-400"}>
                            {isLow ? "Shortage" : "Eligible"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
