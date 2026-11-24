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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-zinc-900 border border-zinc-700/80 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/60">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-white">Pre-Review Attendance Roster</h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-medium">
                Session #{summary.session_number_of_day}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              AI face detection completed. Tap any student row to manually change their attendance before finalizing.
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={submitting}
            className="text-zinc-400 hover:text-white p-2 rounded-lg hover:bg-zinc-800 transition"
          >
            &times;
          </button>
        </div>

        {/* Metric Badges */}
        <div className="p-4 bg-zinc-950/60 border-b border-zinc-800 grid grid-cols-4 gap-3 text-center">
          <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
            <span className="text-[11px] text-zinc-400 uppercase font-medium">Total Enrolled</span>
            <div className="text-lg font-bold text-white mt-0.5">{records.length}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <span className="text-[11px] text-emerald-400 uppercase font-medium">Present</span>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">{presentCount}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <span className="text-[11px] text-amber-400 uppercase font-medium">Needs Review</span>
            <div className="text-lg font-bold text-amber-400 mt-0.5">{reviewCount}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20">
            <span className="text-[11px] text-rose-400 uppercase font-medium">Absent</span>
            <div className="text-lg font-bold text-rose-400 mt-0.5">{absentCount}</div>
          </div>
        </div>

        {/* Student Roster Table */}
        <div className="flex-1 overflow-y-auto p-6 space-y-2">
          <div className="text-xs text-zinc-400 mb-2 flex items-center justify-between">
            <span>Students in Section Roster</span>
            <span className="text-zinc-500">Tap status button to override</span>
          </div>

          <div className="divide-y divide-zinc-800/80 rounded-xl border border-zinc-800 bg-zinc-950/40 overflow-hidden">
            {records.map((r) => (
              <div
                key={r.student_id}
                className="flex items-center justify-between p-3.5 hover:bg-zinc-800/40 transition text-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center font-mono text-xs text-zinc-300 font-bold">
                    {r.student_roll.slice(-3)}
                  </div>
                  <div>
                    <div className="font-medium text-white flex items-center gap-2">
                      {r.student_name}
                      {r.is_manually_edited && (
                        <span className="text-[10px] text-zinc-400 bg-zinc-800 px-1.5 py-0.2 rounded border border-zinc-700">
                          Edited
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-500 font-mono">
                      Roll: {r.student_roll} &bull; Matched in {r.evidence_count} photo(s)
                      {r.max_confidence ? ` (${(r.max_confidence * 100).toFixed(0)}%)` : ""}
                    </div>
                  </div>
                </div>

                {/* Status Toggle Button */}
                <button
                  onClick={() => toggleStudentStatus(r.student_id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    r.status === "PRESENT"
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25"
                      : r.status === "REVIEW"
                      ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25"
                      : "bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25"
                  }`}
                >
                  {r.status === "PRESENT" && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {r.status === "REVIEW" && <AlertTriangle className="w-3.5 h-3.5" />}
                  {r.status === "ABSENT" && <XCircle className="w-3.5 h-3.5" />}
                  <span>{r.status}</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-zinc-800 bg-zinc-900/60 flex items-center justify-between">
          <button
            onClick={handleClose}
            disabled={submitting}
            className="px-4 py-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 text-sm font-medium transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleFinalSubmit}
            disabled={submitting}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition shadow-lg shadow-emerald-600/20 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Finalizing attendance...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Confirm & Submit Attendance</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
