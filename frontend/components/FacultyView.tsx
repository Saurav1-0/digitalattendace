"use client";

import React, { useState, useEffect } from "react";
import {
  Camera,
  Upload,
  AlertCircle,
  Clock,
  CheckCircle,
  FileImage,
  X,
  Loader2,
  Calendar,
  UserCheck,
  ShieldAlert,
} from "lucide-react";
import {
  FacultyAllocation,
  SessionCheckResult,
  SessionSummaryResponse,
  fetchFacultyActiveClasses,
  fetchFacultyList,
  checkSessionDuplicate,
  processAttendanceSession,
  confirmAttendanceSession,
  FacultyUser,
} from "../lib/api";
import AttendanceReviewModal from "./AttendanceReviewModal";

export default function FacultyView() {
  const [facultyMembers, setFacultyMembers] = useState<FacultyUser[]>([]);
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>("prof.sharma");
  const [classes, setClasses] = useState<FacultyAllocation[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Take Attendance State
  const [selectedClass, setSelectedClass] = useState<FacultyAllocation | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<SessionCheckResult | null>(null);
  const [attendanceWeight, setAttendanceWeight] = useState<number>(1);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>("");

  // Review Modal State
  const [activeSessionSummary, setActiveSessionSummary] = useState<SessionSummaryResponse | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Load Faculty List
  useEffect(() => {
    let isMounted = true;
    async function loadFaculty() {
      try {
        const facs = await fetchFacultyList("CUR");
        if (isMounted && facs.length > 0) {
          setFacultyMembers(facs);
          // Default to first faculty
          setSelectedFacultyId(facs[0].id);
        }
      } catch {
        // Fallback
      }
    }
    loadFaculty();
    return () => {
      isMounted = false;
    };
  }, []);

  // Load Classes whenever selectedFacultyId changes
  useEffect(() => {
    let isMounted = true;
    async function loadClassesForFaculty() {
      if (!selectedFacultyId) return;
      setLoadingClasses(true);
      setError(null);
      try {
        const fetched = await fetchFacultyActiveClasses(selectedFacultyId);
        if (isMounted) {
          setClasses(fetched || []);
        }
      } catch (err: unknown) {
        if (isMounted) {
          console.warn("Could not load faculty classes:", err instanceof Error ? err.message : String(err));
          setClasses([]);
        }
      } finally {
        if (isMounted) {
          setLoadingClasses(false);
        }
      }
    }
    loadClassesForFaculty();
    return () => {
      isMounted = false;
    };
  }, [selectedFacultyId]);

  // Start Take Attendance flow
  const handleSelectClass = async (cls: FacultyAllocation) => {
    setSelectedClass(cls);
    setSelectedFiles([]);
    setSuccessMessage(null);
    setError(null);

    try {
      const checkRes = await checkSessionDuplicate(cls.allocation_id);
      setDuplicateWarning(checkRes);
    } catch (err: unknown) {
      console.warn("Duplicate check error:", err instanceof Error ? err.message : String(err));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setSelectedFiles(Array.from(e.target.files));
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRunProcessing = async () => {
    if (!selectedClass) return;
    if (selectedFiles.length === 0) {
      setError("Please select or capture at least 1 classroom photo.");
      return;
    }

    setIsProcessing(true);
    setError(null);
    setProcessingStatus("Uploading photos to Firebase Cloud Storage & initializing YuNet detector...");

    try {
      const formData = new FormData();
      formData.append("allocation_id", selectedClass.allocation_id);
      formData.append("attendance_weight", String(attendanceWeight));
      formData.append("session_number_of_day", String(duplicateWarning?.next_session_number || 1));

      selectedFiles.forEach((file) => {
        formData.append("files", file);
      });

      setProcessingStatus("Detecting faces and comparing against section gallery via SFace (128D)...");
      const summary = await processAttendanceSession(formData);

      setIsProcessing(false);
      setActiveSessionSummary(summary);
    } catch (err: unknown) {
      setIsProcessing(false);
      setError(err instanceof Error ? err.message : "Failed to process attendance photos.");
    }
  };

  const handleConfirmAttendance = async (records: { student_id: string; status: string }[]) => {
    if (!activeSessionSummary || !selectedClass) return;
    try {
      await confirmAttendanceSession(
        activeSessionSummary.session_id,
        selectedFacultyId,
        records
      );
      setActiveSessionSummary(null);
      setSelectedClass(null);
      setSelectedFiles([]);
      setSuccessMessage(
        "Attendance confirmed successfully! Session ledger saved in Neon PostgreSQL and classroom evidence archived in Firebase Storage."
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to confirm session attendance.");
    }
  };

  const currentFaculty = facultyMembers.find((f) => f.id === selectedFacultyId);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Faculty Profile Bar */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-white tracking-tight">Faculty Attendance Portal</h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Assigned Subjects Only
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Take attendance, review YuNet face detections, and verify classroom sessions for your assigned curriculum.
            </p>
          </div>
        </div>

        {/* Faculty Switcher */}
        <div className="flex items-center gap-2 bg-zinc-800/80 p-2 rounded-xl border border-zinc-700/60 text-xs">
          <span className="text-zinc-400 font-medium pl-1">Faculty:</span>
          <select
            value={selectedFacultyId}
            onChange={(e) => {
              setSelectedFacultyId(e.target.value);
              setSelectedClass(null);
            }}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-white font-medium text-xs focus:outline-none focus:border-emerald-500"
          >
            {facultyMembers.map((fac) => (
              <option key={fac.id} value={fac.id}>
                {fac.full_name} ({fac.email})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Success Alert */}
      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-3 text-xs sm:text-sm font-medium">
            <CheckCircle className="w-5 h-5 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-3 text-xs sm:text-sm font-medium">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main View: Class Cards or Take Attendance Form */}
      {!selectedClass ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">
                Assigned Subjects for {currentFaculty ? currentFaculty.full_name : "Faculty"}
              </h3>
              <p className="text-xs text-zinc-400">
                You can only take attendance for sections allocated to you by the Department Head.
              </p>
            </div>
            <span className="text-xs text-zinc-500 font-mono">Academic Year 2026-2027</span>
          </div>

          {loadingClasses ? (
            <div className="p-12 text-center text-zinc-400 text-xs flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
              <span>Loading assigned subjects...</span>
            </div>
          ) : classes.length === 0 ? (
            <div className="p-8 rounded-2xl bg-zinc-900 border border-dashed border-zinc-800 text-center space-y-3">
              <ShieldAlert className="w-8 h-8 text-amber-400 mx-auto" />
              <h4 className="text-sm font-bold text-white">No Subjects Allocated</h4>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                No subjects are currently assigned to {currentFaculty?.full_name}. Please open the HOD Portal to allocate subjects and class sections.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {classes.map((cls) => (
                <div
                  key={cls.allocation_id}
                  className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 transition-all group flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300 font-semibold border border-zinc-700">
                        {cls.subject_code}
                      </span>
                      <span className="text-xs text-emerald-400 font-medium flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse" />
                        Active Allocation
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-white group-hover:text-emerald-400 transition">
                      {cls.subject_name}
                    </h4>
                    <p className="text-xs text-zinc-400 mt-1">
                      Semester {cls.semester} &bull; Section {cls.section_name} ({cls.academic_year})
                    </p>
                  </div>

                  <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                      <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Ready to scan</span>
                    </div>
                    <button
                      onClick={() => handleSelectClass(cls)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition shadow-md shadow-emerald-600/10 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Mark Attendance</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Take Attendance Step */
        <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-6">
          {/* Header of Active Step */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                  {selectedClass.subject_code}
                </span>
                <h3 className="text-base font-bold text-white">{selectedClass.subject_name}</h3>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Semester {selectedClass.semester} &bull; Section {selectedClass.section_name} ({selectedClass.academic_year})
              </p>
            </div>

            <button
              onClick={() => setSelectedClass(null)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 transition cursor-pointer self-start sm:self-auto"
            >
              &larr; Switch Subject
            </button>
          </div>

          {/* 2nd-Class-of-Day Warning Pill */}
          {duplicateWarning?.warning_message && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-3">
              <Clock className="w-5 h-5 flex-shrink-0 text-amber-400" />
              <div>
                <p className="font-semibold">{duplicateWarning.warning_message}</p>
                <p className="text-[11px] text-amber-400/80 mt-0.5">
                  This will be recorded as Session #{duplicateWarning.next_session_number} for today.
                </p>
              </div>
            </div>
          )}

          {/* Session Parameters: Weight Selector */}
          <div className="p-4 rounded-xl bg-zinc-950/60 border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-white block">Session Attendance Weight</span>
              <span className="text-[11px] text-zinc-400">
                1 for regular 1-hour lectures; 2 for 2-hour laboratory or block sessions.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAttendanceWeight(1)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  attendanceWeight === 1
                    ? "bg-emerald-600 text-white"
                    : "bg-zinc-800 text-zinc-400 hover:text-white"
                }`}
              >
                1 Weight (Regular)
              </button>
              <button
                type="button"
                onClick={() => setAttendanceWeight(2)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  attendanceWeight === 2
                    ? "bg-emerald-600 text-white"
                    : "bg-zinc-800 text-zinc-400 hover:text-white"
                }`}
              >
                2 Weight (Lab Session)
              </button>
            </div>
          </div>

          {/* Multi-Angle Photo Upload Zone */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-200">
                Classroom Photos (Upload 1 to 4 angles for full-room coverage)
              </label>
              <span className="text-[11px] text-zinc-400">{selectedFiles.length} file(s) selected</span>
            </div>

            <div className="border-2 border-dashed border-zinc-700/80 hover:border-emerald-500/60 rounded-2xl p-6 text-center bg-zinc-950/40 transition">
              <input
                type="file"
                multiple
                accept="image/*"
                id="classroom-photos"
                onChange={handleFileChange}
                className="hidden"
              />
              <label htmlFor="classroom-photos" className="cursor-pointer space-y-2 block">
                <div className="w-12 h-12 rounded-xl bg-zinc-800 flex items-center justify-center mx-auto text-emerald-400">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="text-xs font-medium text-zinc-200">
                  Click to select photos or drag and drop
                </div>
                <p className="text-[11px] text-zinc-500">
                  Wide angle left, front, right coverage supported. Uploaded directly to Firebase Storage.
                </p>
              </label>
            </div>

            {/* Selected File Badges / Previews */}
            {selectedFiles.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {selectedFiles.map((file, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FileImage className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      <span className="truncate text-zinc-300 font-mono text-[11px]">{file.name}</span>
                    </div>
                    <button
                      onClick={() => removeFile(idx)}
                      className="text-zinc-500 hover:text-rose-400 p-0.5 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Button */}
          <div className="pt-4 border-t border-zinc-800 flex items-center justify-end gap-3">
            <button
              onClick={() => setSelectedClass(null)}
              className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleRunProcessing}
              disabled={isProcessing || selectedFiles.length === 0}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer shadow-lg shadow-emerald-600/20"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing AI Match...</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>Run AI Section Recognition</span>
                </>
              )}
            </button>
          </div>

          {/* Progress Toast */}
          {isProcessing && (
            <div className="p-3.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-xs text-zinc-300 flex items-center gap-3 animate-pulse">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
              <span>{processingStatus}</span>
            </div>
          )}
        </div>
      )}

      {/* Interactive Review Modal */}
      {activeSessionSummary && (
        <AttendanceReviewModal
          summary={activeSessionSummary}
          onConfirm={handleConfirmAttendance}
          onCancel={() => setActiveSessionSummary(null)}
        />
      )}
    </div>
  );
}
