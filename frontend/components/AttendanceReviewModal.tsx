"use client";

import React, { useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Check, Loader2 } from "lucide-react";
import { SessionSummaryResponse, AttendanceRecordOut } from "../lib/api";

interface AttendanceReviewModalProps {
  summary: SessionSummaryResponse;
  facultyId?: string;
  onConfirm: (records: { student_id: string; status: string }[]) => Promise<void>;
  onClose?: () => void;
  onCancel?: () => void;
}

export default function AttendanceReviewModal({
  summary,
  onConfirm,
  onClose,
  onCancel,
}: AttendanceReviewModalProps) {
  const handleClose = onClose || onCancel || (() => {});
  // Local state for interactive overrides before submission
  const [records, setRecords] = useState<AttendanceRecordOut[]>(summary.records);
  const [submitting, setSubmitting] = useState(false);

  // Toggle student between PRESENT and ABSENT
  const toggleStudentStatus = (studentId: string) => {
    setRecords((prev) =>
      prev.map((r) => {
        if (r.student_id === studentId) {
          const nextStatus = r.status === "PRESENT" ? "ABSENT" : "PRESENT";
          return { ...r, status: nextStatus, is_manually_edited: true };
        }
        return r;
      })
    );
  };

  const presentCount = records.filter((r) => r.status === "PRESENT").length;
  const reviewCount = records.filter((r) => r.status === "REVIEW").length;
  const absentCount = records.filter((r) => r.status === "ABSENT").length;

  const handleFinalSubmit = async () => {
    setSubmitting(true);
    try {
      const payload = records.map((r) => ({
        student_id: r.student_id,
        // Convert any unconfirmed REVIEW into PRESENT or ABSENT
        status: r.status === "REVIEW" ? "PRESENT" : r.status,
      }));
      await onConfirm(payload);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#09090b] border border-white/[0.12] rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">Review Attendance Roster</h2>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-medium font-mono">
                Session #{summary.session_number_of_day}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Tap any student to toggle Present / Absent status before saving.
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={submitting}
            className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-white/[0.06] transition"
          >
            &times;
          </button>
        </div>

        {/* Metric Badges */}
        <div className="p-3.5 bg-white/[0.02] border-b border-white/[0.06] grid grid-cols-4 gap-2.5 text-center">
          <div className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            <span className="text-[10px] text-zinc-400 uppercase font-medium">Enrolled</span>
            <div className="text-base font-bold text-white mt-0.5">{records.length}</div>
          </div>
          <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <span className="text-[10px] text-emerald-400 uppercase font-medium">Present</span>
            <div className="text-base font-bold text-emerald-400 mt-0.5">{presentCount}</div>
          </div>
          <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <span className="text-[10px] text-amber-400 uppercase font-medium">Review</span>
            <div className="text-base font-bold text-amber-400 mt-0.5">{reviewCount}</div>
          </div>
          <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20">
            <span className="text-[10px] text-rose-400 uppercase font-medium">Absent</span>
            <div className="text-base font-bold text-rose-400 mt-0.5">{absentCount}</div>
          </div>
        </div>

        {/* Student Roster Table */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <div className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.08] bg-zinc-950/40 overflow-hidden">
            {records.map((r) => (
              <div
                key={r.student_id}
                className="flex items-center justify-between p-3 hover:bg-white/[0.02] transition text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center font-mono text-[11px] text-zinc-300 font-bold">
                    {r.student_roll.slice(-3)}
                  </div>
                  <div>
                    <div className="font-medium text-white text-xs flex items-center gap-1.5">
                      {r.student_name}
                      {r.is_manually_edited && (
                        <span className="text-[9px] text-zinc-400 bg-white/[0.06] px-1 py-0.2 rounded border border-white/[0.08]">
                          Edited
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500 font-mono">
                      {r.student_roll} &bull; {r.evidence_count} match(es)
                    </div>
                  </div>
                </div>

                {/* Status Toggle Button */}
                <button
                  onClick={() => toggleStudentStatus(r.student_id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    r.status === "PRESENT"
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25"
                      : r.status === "REVIEW"
                      ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25"
                      : "bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25"
                  }`}
                >
                  {r.status === "PRESENT" && <CheckCircle2 className="w-3 h-3" />}
                  {r.status === "REVIEW" && <AlertTriangle className="w-3 h-3" />}
                  {r.status === "ABSENT" && <XCircle className="w-3 h-3" />}
                  <span>{r.status}</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-3.5 border-t border-white/[0.08] bg-zinc-950/60 flex items-center justify-between">
          <button
            onClick={handleClose}
            disabled={submitting}
            className="px-3.5 py-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.05] text-xs font-medium transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleFinalSubmit}
            disabled={submitting}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition shadow-md shadow-indigo-600/30 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Confirm Attendance</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
