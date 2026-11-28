"use client";

import React, { useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Check, Loader2, X } from "lucide-react";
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
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-2xl h-full bg-white border-l border-zinc-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-zinc-200 bg-zinc-50/80 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-zinc-900">Review Attendance Roster</h2>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold font-mono">
                Session #{summary.session_number_of_day}
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              Tap any student badge to toggle Present / Absent status before confirming.
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={submitting}
            className="text-zinc-400 hover:text-zinc-700 p-1.5 rounded-lg hover:bg-zinc-200/60 transition cursor-pointer"
            title="Close Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Metric Badges */}
        <div className="p-3.5 bg-zinc-50/50 border-b border-zinc-200 grid grid-cols-4 gap-2.5 text-center">
          <div className="p-2 rounded-xl bg-white border border-zinc-200 shadow-2xs">
            <span className="text-[10px] text-zinc-500 uppercase font-semibold">Enrolled</span>
            <div className="text-base font-bold text-zinc-900 mt-0.5">{records.length}</div>
          </div>
          <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 shadow-2xs">
            <span className="text-[10px] text-emerald-700 uppercase font-semibold">Present</span>
            <div className="text-base font-bold text-emerald-700 mt-0.5">{presentCount}</div>
          </div>
          <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 shadow-2xs">
            <span className="text-[10px] text-amber-700 uppercase font-semibold">Review</span>
            <div className="text-base font-bold text-amber-700 mt-0.5">{reviewCount}</div>
          </div>
          <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 shadow-2xs">
            <span className="text-[10px] text-rose-700 uppercase font-semibold">Absent</span>
            <div className="text-base font-bold text-rose-700 mt-0.5">{absentCount}</div>
          </div>
        </div>

        {/* Student Roster List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <div className="divide-y divide-zinc-200/80 rounded-xl border border-zinc-200 bg-white overflow-hidden shadow-2xs">
            {records.map((r) => (
              <div
                key={r.student_id}
                className="flex items-center justify-between p-3 hover:bg-zinc-50 transition text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center font-mono text-[11px] text-zinc-700 font-bold">
                    {(r.student_roll || "—").slice(-3)}
                  </div>
                  <div>
                    <div className="font-semibold text-zinc-900 text-xs flex items-center gap-1.5">
                      {r.student_name}
                      {r.is_manually_edited && (
                        <span className="text-[9px] text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-200 font-medium">
                          Edited
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500 font-mono">
                      {r.student_roll || "No Roll"} &bull; {r.evidence_count} match(es)
                    </div>
                  </div>
                </div>

                {/* Status Toggle Button */}
                <button
                  onClick={() => toggleStudentStatus(r.student_id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer shadow-2xs ${
                    r.status === "PRESENT"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100"
                      : r.status === "REVIEW"
                      ? "bg-amber-50 text-amber-700 border border-amber-300 hover:bg-amber-100"
                      : "bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100"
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
        <div className="p-4 border-t border-zinc-200 bg-white flex items-center justify-between">
          <button
            onClick={handleClose}
            disabled={submitting}
            className="px-4 py-2 rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 text-xs font-semibold transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleFinalSubmit}
            disabled={submitting}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-sm shadow-indigo-600/30 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving Roster...</span>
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
