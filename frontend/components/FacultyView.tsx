"use client";

import React, { useState, useEffect, useRef, useSyncExternalStore } from "react";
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
  ChevronLeft,
  ChevronRight,
  History,
  Check,
  CalendarDays,
  Sparkles,
  ArrowLeft,
  BookOpen,
  Eye,
  Maximize2,
} from "lucide-react";
import {
  FacultyAllocation,
  SessionCheckResult,
  SessionSummaryResponse,
  SessionHistoryItem,
  fetchFacultyActiveClasses,
  fetchFacultyList,
  checkSessionDuplicate,
  processAttendanceSession,
  confirmAttendanceSession,
  fetchSessionDates,
  fetchSessionHistory,
  fetchColleges,
  FacultyUser,
  getMediaUrl,
} from "../lib/api";
import AttendanceReviewModal from "./AttendanceReviewModal";

const emptySubscribe = () => () => {};

const getTodayStr = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function FacultyView() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [facultyMembers, setFacultyMembers] = useState<FacultyUser[]>([]);
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>("prof.sharma");
  const [classes, setClasses] = useState<FacultyAllocation[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active Subject Selection
  const [selectedClass, setSelectedClass] = useState<FacultyAllocation | null>(null);
  const [viewMode, setViewMode] = useState<"history" | "take_attendance">("history");

  // Date-wise Attendance History State
  const [selectedDate, setSelectedDate] = useState<string>("");
  const effectiveDate = selectedDate || (mounted ? getTodayStr() : "");

  const [sessionDates, setSessionDates] = useState<string[]>([]);
  const [dateSessions, setDateSessions] = useState<SessionHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const dateScrollRef = useRef<HTMLDivElement>(null);

  // Take Attendance State
  const [duplicateWarning, setDuplicateWarning] = useState<SessionCheckResult | null>(null);
  const [attendanceWeight, setAttendanceWeight] = useState<number>(1);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>("");

  // Review Modal State
  const [activeSessionSummary, setActiveSessionSummary] = useState<SessionSummaryResponse | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Photo Viewer Modals State
  const [viewingPhotosSession, setViewingPhotosSession] = useState<SessionHistoryItem | null>(null);
  const [activePhotoTab, setActivePhotoTab] = useState<"annotated" | "raw">("annotated");
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState<number>(0);
  const [previewUploadFile, setPreviewUploadFile] = useState<{ file: File; url: string; index: number } | null>(null);

  // Helper to dynamically keep URL in sync
  const updateUrlParams = (updates: {
    faculty_id?: string;
    allocation_id?: string | null;
    date?: string;
    mode?: string;
  }) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (updates.faculty_id) url.searchParams.set("faculty_id", updates.faculty_id);
    if (updates.allocation_id !== undefined) {
      if (updates.allocation_id) url.searchParams.set("allocation_id", updates.allocation_id);
      else url.searchParams.delete("allocation_id");
    }
    const d = updates.date || effectiveDate;
    if (d) url.searchParams.set("date", d);
    if (updates.mode) {
      if (updates.mode === "take_attendance") url.searchParams.set("mode", "take_attendance");
      else url.searchParams.delete("mode");
    }
    window.history.replaceState(null, "", url.toString());
  };

  // 1. Initial Load: Faculty List
  useEffect(() => {
    let isMounted = true;
    async function loadFaculty() {
      try {
        const cols = await fetchColleges().catch(() => []);
        const activeCid = cols.length > 0 ? (cols[0].code || cols[0].id) : undefined;
        const facs = await fetchFacultyList(activeCid);
        if (isMounted) {
          const params = new URLSearchParams(window.location.search);
          const urlDate = params.get("date");
          if (urlDate && /^\d{4}-\d{2}-\d{2}$/.test(urlDate)) {
            setSelectedDate(urlDate);
          }
          if (params.get("mode") === "take_attendance") {
            setViewMode("take_attendance");
          }

          if (facs && facs.length > 0) {
            setFacultyMembers(facs);
            const urlFacId = params.get("faculty_id");
            const targetFac = facs.find((f) => f.id === urlFacId) || facs[0];
            setSelectedFacultyId(targetFac.id);
          } else {
            setFacultyMembers([]);
            setSelectedFacultyId("");
          }
        }
      } catch {
        if (isMounted) {
          setFacultyMembers([]);
          setSelectedFacultyId("");
        }
      }
    }
    loadFaculty();
    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Load Classes whenever selectedFacultyId changes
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

          // Restore class from URL ONLY if allocation_id was explicitly provided in the URL!
          const params = new URLSearchParams(window.location.search);
          const urlAllocId = params.get("allocation_id");
          if (urlAllocId) {
            const matched = fetched?.find((c) => c.allocation_id === urlAllocId);
            if (matched) {
              setSelectedClass(matched);
            } else {
              setSelectedClass(null);
            }
          } else {
            // First show all classes assigned to the selected faculty
            setSelectedClass(null);
          }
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

  // 3. Load Session Dates and History whenever selectedClass or effectiveDate changes
  useEffect(() => {
    let isMounted = true;
    async function loadHistory() {
      if (!selectedClass || !effectiveDate) {
        setSessionDates([]);
        setDateSessions([]);
        return;
      }
      setLoadingHistory(true);
      try {
        const [dates, sessions] = await Promise.all([
          fetchSessionDates(selectedClass.allocation_id),
          fetchSessionHistory(selectedClass.allocation_id, effectiveDate),
        ]);
        if (isMounted) {
          setSessionDates(dates);
          setDateSessions(sessions);
        }
      } catch (err: unknown) {
        if (isMounted) {
          console.warn("Failed to load session history:", err instanceof Error ? err.message : String(err));
          setDateSessions([]);
        }
      } finally {
        if (isMounted) {
          setLoadingHistory(false);
        }
      }
    }
    loadHistory();
    return () => {
      isMounted = false;
    };
  }, [selectedClass, effectiveDate]);

  // Select a subject/class
  const handleSelectClass = async (cls: FacultyAllocation) => {
    setSelectedClass(cls);
    setSelectedFiles([]);
    setSuccessMessage(null);
    setError(null);
    setViewMode("history");

    updateUrlParams({
      faculty_id: selectedFacultyId,
      allocation_id: cls.allocation_id,
      date: effectiveDate,
      mode: "history",
    });

    try {
      const checkRes = await checkSessionDuplicate(cls.allocation_id);
      setDuplicateWarning(checkRes);
    } catch (err: unknown) {
      console.warn("Duplicate check error:", err instanceof Error ? err.message : String(err));
    }
  };

  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    updateUrlParams({
      faculty_id: selectedFacultyId,
      allocation_id: selectedClass?.allocation_id,
      date: dateStr,
      mode: viewMode,
    });
  };

  const handleSwitchFaculty = (newFacId: string) => {
    setSelectedFacultyId(newFacId);
    setSelectedClass(null);
    updateUrlParams({ faculty_id: newFacId, allocation_id: null });
  };

  const handleReturnToSubjectList = () => {
    setSelectedClass(null);
    updateUrlParams({ allocation_id: null });
  };

  // Generate 28-day scrollable window + any historical session dates
  // Sorted descending so today (current date) is at index 0 (on screen without scrolling)
  const generateDatePills = () => {
    if (!mounted) return [];

    const list: {
      dateStr: string;
      dayName: string;
      dayNum: number;
      monthName: string;
      isToday: boolean;
      hasData: boolean;
    }[] = [];

    const todayObj = new Date();
    // 0 to 27 days back: Today (i=0) down to past dates
    for (let i = 0; i <= 27; i++) {
      const d = new Date();
      d.setDate(todayObj.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const dateStr = `${year}-${month}-${day}`;
      list.push({
        dateStr,
        dayName: d.toLocaleDateString("en-US", { weekday: "short" }),
        dayNum: d.getDate(),
        monthName: d.toLocaleDateString("en-US", { month: "short" }),
        isToday: i === 0,
        hasData: sessionDates.includes(dateStr),
      });
    }

    // Include older dates if session records exist further back
    for (const dStr of sessionDates) {
      if (!list.some((item) => item.dateStr === dStr)) {
        const d = new Date(dStr + "T00:00:00");
        list.push({
          dateStr: dStr,
          dayName: d.toLocaleDateString("en-US", { weekday: "short" }),
          dayNum: d.getDate(),
          monthName: d.toLocaleDateString("en-US", { month: "short" }),
          isToday: false,
          hasData: true,
        });
      }
    }

    // Sort descending: newest first so current date is immediately visible at the left without scrolling
    return list.sort((a, b) => b.dateStr.localeCompare(a.dateStr));
  };

  // Keep the active/current date smoothly visible without requiring manual scroll
  useEffect(() => {
    if (!dateScrollRef.current) return;
    const activeEl = dateScrollRef.current.querySelector(
      `[data-date="${effectiveDate}"]`
    ) as HTMLElement | null;
    if (activeEl) {
      activeEl.scrollIntoView({
        behavior: "smooth",
        inline: "nearest",
        block: "nearest",
      });
    }
  }, [effectiveDate, selectedClass]);

  const scrollDates = (offset: number) => {
    if (dateScrollRef.current) {
      dateScrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  // Take Attendance File handlers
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
    setProcessingStatus("Uploading classroom photos and analyzing angles...");

    try {
      const formData = new FormData();
      formData.append("allocation_id", selectedClass.allocation_id);
      formData.append("attendance_weight", String(attendanceWeight));
      formData.append("session_number_of_day", String(duplicateWarning?.next_session_number || 1));

      selectedFiles.forEach((file) => {
        formData.append("files", file);
      });

      setProcessingStatus("Matching student faces against enrolled section roster...");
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
      setSelectedFiles([]);
      setSuccessMessage(
        "Attendance confirmed successfully! Session record and verified classroom evidence archived."
      );

      // Refresh dates and history on today's date
      const updatedDates = await fetchSessionDates(selectedClass.allocation_id);
      setSessionDates(updatedDates);
      const todayStr = getTodayStr();
      setSelectedDate(todayStr);
      const updatedSessions = await fetchSessionHistory(selectedClass.allocation_id, todayStr);
      setDateSessions(updatedSessions);

      // Return to history mode
      setViewMode("history");
      updateUrlParams({
        faculty_id: selectedFacultyId,
        allocation_id: selectedClass.allocation_id,
        date: todayStr,
        mode: "history",
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to confirm session attendance.");
    }
  };

  const currentFaculty = facultyMembers.find((f) => f.id === selectedFacultyId);
  const datePills = generateDatePills();

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Faculty Profile Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/60 border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 flex-shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">Faculty Attendance</h2>
            <p className="text-xs text-zinc-400">Classroom attendance sessions and student records</p>
          </div>
        </div>

        {/* Faculty Switcher */}
        <div className="flex items-center gap-2">
          {facultyMembers.length === 0 ? (
            <span className="text-xs text-zinc-500 font-medium">No faculty registered</span>
          ) : (
            <select
              value={selectedFacultyId}
              onChange={(e) => handleSwitchFaculty(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-white/[0.08] text-white font-medium text-xs focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              {facultyMembers.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.full_name} ({fac.email})
                </option>
              ))}
            </select>
          )}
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

      {/* Main View: Class Selection Cards vs Active Subject Portal */}
      {!selectedClass ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-400" />
                <span>Assigned Classes ({classes.length})</span>
              </h3>
              <p className="text-xs text-zinc-400">
                Classes allocated to {currentFaculty?.full_name || "Faculty"}. Select a class below to inspect records or take attendance.
              </p>
            </div>
            <span className="text-[11px] font-mono text-indigo-300 bg-indigo-500/10 px-2.5 py-1 rounded-lg border border-indigo-500/20 self-start sm:self-auto">
              {currentFaculty?.full_name || "Faculty"}
            </span>
          </div>

          {loadingClasses ? (
            <div className="p-12 text-center text-zinc-400 text-xs flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
              <span>Loading assigned classes...</span>
            </div>
          ) : classes.length === 0 ? (
            <div className="p-8 rounded-2xl bg-zinc-900/40 border border-dashed border-white/[0.08] text-center space-y-2">
              <ShieldAlert className="w-8 h-8 text-amber-400 mx-auto" />
              <h4 className="text-sm font-bold text-white">No Classes Allocated</h4>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                No classes are currently assigned to {currentFaculty?.full_name}. Contact HOD for subject allocation.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {classes.map((cls) => (
                <div
                  key={cls.allocation_id}
                  onClick={() => handleSelectClass(cls)}
                  className="p-5 rounded-2xl bg-zinc-900/60 border border-white/[0.08] hover:border-indigo-500/50 hover:bg-zinc-900/80 transition-all duration-200 group flex flex-col justify-between space-y-4 shadow-sm cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 font-semibold border border-indigo-500/20">
                        {cls.subject_code}
                      </span>
                      <span className="text-[11px] text-zinc-400 font-medium bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">
                        Sem {cls.semester} &bull; Sec {cls.section_name}
                      </span>
                    </div>
                    <h4 className="text-base font-semibold text-white group-hover:text-indigo-300 transition">
                      {cls.subject_name}
                    </h4>
                    <p className="text-xs text-zinc-500 mt-1">
                      Academic Year: {cls.academic_year || "Current"}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
                    <span className="text-indigo-400 font-medium group-hover:text-indigo-300 flex items-center gap-1.5 transition">
                      <History className="w-3.5 h-3.5" />
                      <span>Open Attendance</span>
                    </span>
                    <span className="text-zinc-500 group-hover:text-zinc-300 group-hover:translate-x-1 transition-transform">
                      &rarr;
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Selected Subject Portal (History + Take Attendance) */
        <div className="space-y-5">
          {/* Active Subject Header */}
          <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900/60 border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={handleReturnToSubjectList}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition cursor-pointer mr-1"
                  title="Back to all assigned classes"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-indigo-400" />
                  <span>All Classes</span>
                </button>
                <span className="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                  {selectedClass.subject_code}
                </span>
                <h3 className="text-base font-bold text-white">{selectedClass.subject_name}</h3>
              </div>
              <p className="text-xs text-zinc-400 pl-1">
                Semester {selectedClass.semester} &bull; Section {selectedClass.section_name}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Mode Switchers */}
              <button
                onClick={() => {
                  setViewMode("history");
                  updateUrlParams({
                    faculty_id: selectedFacultyId,
                    allocation_id: selectedClass.allocation_id,
                    date: effectiveDate,
                    mode: "history",
                  });
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  viewMode === "history"
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
                    : "text-zinc-400 hover:text-white bg-white/[0.04] border border-white/[0.06]"
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Records</span>
              </button>

              <button
                onClick={() => {
                  setViewMode("take_attendance");
                  updateUrlParams({
                    faculty_id: selectedFacultyId,
                    allocation_id: selectedClass.allocation_id,
                    date: effectiveDate,
                    mode: "take_attendance",
                  });
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  viewMode === "take_attendance"
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
                    : "bg-white/[0.04] text-zinc-300 hover:text-white hover:bg-white/[0.08] border border-white/[0.06]"
                }`}
              >
                <Camera className="w-3.5 h-3.5 text-indigo-400" />
                <span>+ Take Attendance</span>
              </button>
            </div>
          </div>

          {/* VIEW MODE 1: HISTORICAL ATTENDANCE DATE-WISE */}
          {viewMode === "history" && (
            <div className="space-y-5">
              {/* Horizontal Scroll of Dates */}
              <div className="p-4 rounded-2xl bg-zinc-900/60 border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-bold text-white">Attendance Date</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleSelectDate(getTodayStr())}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                        mounted && effectiveDate === getTodayStr()
                          ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/30 font-semibold"
                          : "bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border-white/[0.06]"
                      }`}
                    >
                      Today
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => scrollDates(-240)}
                        className="p-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-white transition cursor-pointer border border-white/[0.06]"
                        title="Scroll Left"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => scrollDates(240)}
                        className="p-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-white transition cursor-pointer border border-white/[0.06]"
                        title="Scroll Right"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Horizontal Date Picker Strip */}
                <div
                  ref={dateScrollRef}
                  className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 scroll-smooth no-scrollbar"
                  style={{ scrollbarWidth: "thin" }}
                >
                  {!mounted || datePills.length === 0 ? (
                    <div className="h-16 w-full flex items-center justify-center text-zinc-500 text-xs gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                      <span>Loading calendar...</span>
                    </div>
                  ) : (
                    datePills.map((p) => {
                      const isSelected = p.dateStr === effectiveDate;
                      return (
                        <button
                          key={p.dateStr}
                          data-date={p.dateStr}
                          onClick={() => handleSelectDate(p.dateStr)}
                          className={`flex-shrink-0 flex flex-col items-center justify-center w-16 py-2 px-1.5 rounded-xl transition cursor-pointer border relative ${
                            isSelected
                              ? "bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/30 font-bold"
                              : p.isToday
                              ? "bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-200 border-indigo-500/40"
                              : p.hasData
                              ? "bg-zinc-800/90 hover:bg-zinc-800 text-zinc-200 border-indigo-500/40"
                              : "bg-zinc-950/40 hover:bg-zinc-900/60 text-zinc-400 border-white/[0.06]"
                          }`}
                        >
                          {/* Dot indicator for dates with attendance records */}
                          {p.hasData && (
                            <span
                              className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
                                isSelected ? "bg-white animate-pulse" : "bg-emerald-400"
                              }`}
                              title="Attendance recorded"
                            />
                          )}

                          <span
                            className={`text-[10px] uppercase font-semibold ${
                              isSelected ? "text-indigo-100" : p.isToday ? "text-indigo-400" : "text-zinc-500"
                            }`}
                          >
                            {p.dayName}
                          </span>
                          <span className="text-base font-mono font-bold leading-tight my-0.5">
                            {p.dayNum}
                          </span>
                          <span
                            className={`text-[10px] ${
                              isSelected
                                ? "text-indigo-100 font-semibold"
                                : p.isToday
                                ? "text-indigo-300 font-bold"
                                : "text-zinc-400"
                            }`}
                          >
                            {p.isToday ? "Today" : p.monthName}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Records on Selected Date */}
              {loadingHistory ? (
                <div className="p-10 text-center text-zinc-400 text-xs flex items-center justify-center gap-2 bg-zinc-900/40 border border-white/[0.08] rounded-2xl">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                  <span>Loading records for {effectiveDate}...</span>
                </div>
              ) : dateSessions.length === 0 ? (
                /* No Attendance Taken on Selected Date */
                <div className="p-8 rounded-2xl bg-zinc-900/30 border border-dashed border-white/[0.08] text-center space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-zinc-500 mx-auto">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="text-sm font-semibold text-white">
                      No Records on {effectiveDate}
                    </h4>
                    <p className="text-xs text-zinc-400">
                      No attendance registered for {selectedClass.subject_code} on this date.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setViewMode("take_attendance");
                      updateUrlParams({
                        faculty_id: selectedFacultyId,
                        allocation_id: selectedClass.allocation_id,
                        date: effectiveDate,
                        mode: "take_attendance",
                      });
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition shadow-md shadow-indigo-600/20 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>+ Take Attendance</span>
                  </button>
                </div>
              ) : (
                /* Attendance Records List on Selected Date */
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Sessions ({dateSessions.length})</span>
                        <span className="text-xs text-zinc-400 font-normal">
                          &bull; {effectiveDate}
                        </span>
                      </h4>
                    </div>

                    <button
                      onClick={() => {
                        setViewMode("take_attendance");
                        updateUrlParams({
                          faculty_id: selectedFacultyId,
                          allocation_id: selectedClass.allocation_id,
                          date: effectiveDate,
                          mode: "take_attendance",
                        });
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-indigo-300 text-xs font-semibold border border-white/[0.06] transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Take Another Session</span>
                    </button>
                  </div>

                  {dateSessions.map((session) => {
                    const total = session.total_enrolled || session.records.length;
                    const present = session.present_count;
                    const absent = session.absent_count;
                    const pct = total > 0 ? ((present / total) * 100).toFixed(1) : "0.0";

                    return (
                      <div
                        key={session.session_id}
                        className="rounded-2xl bg-zinc-900/60 border border-white/[0.08] overflow-hidden shadow-sm space-y-4 p-5"
                      >
                        {/* Session Stats Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                                Session #{session.session_number_of_day}
                              </span>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.04] text-zinc-300 border border-white/[0.08]">
                                Weight: {session.attendance_weight} hr
                              </span>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                {session.status}
                              </span>
                            </div>
                            {session.verified_at && (
                              <p className="text-[11px] text-zinc-500 mt-0.5">
                                Verified: {new Date(session.verified_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              </p>
                            )}
                          </div>

                          {/* Quick Counters & Photos Button */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {session.photos && session.photos.length > 0 && (
                              <button
                                onClick={() => {
                                  setViewingPhotosSession(session);
                                  setActivePhotoTab("annotated");
                                  setSelectedPhotoIdx(0);
                                }}
                                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-semibold transition cursor-pointer"
                                title="View classroom photos and AI detection boxes"
                              >
                                <Camera className="w-3.5 h-3.5 text-indigo-400" />
                                <span>Class Photos ({session.photos.length})</span>
                              </button>
                            )}
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-white/[0.04] text-zinc-300 border border-white/[0.08]">
                              Total: <strong>{total}</strong>
                            </span>
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                              Present: <strong>{present}</strong>
                            </span>
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20 font-medium">
                              Absent: <strong>{absent}</strong>
                            </span>
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-mono font-bold">
                              {pct}%
                            </span>
                          </div>
                        </div>

                        {/* Students Table */}
                        <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-white/[0.03] uppercase text-zinc-400 text-[10px] border-b border-white/[0.06]">
                              <tr>
                                <th className="py-2.5 px-3">Roll / Reg No</th>
                                <th className="py-2.5 px-3">Student Name</th>
                                <th className="py-2.5 px-3">Status</th>
                                <th className="py-2.5 px-3">Biometric Evidence</th>
                                <th className="py-2.5 px-3 text-right">Audit</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.05]">
                              {session.records.map((rec) => {
                                const isPresent = rec.status === "PRESENT";
                                return (
                                  <tr key={rec.id} className="hover:bg-white/[0.02] transition">
                                    <td className="py-2.5 px-3 font-mono text-white">
                                      <div className="font-semibold">
                                        {rec.roll_number || rec.registration_number || "—"}
                                      </div>
                                      {rec.roll_number && rec.registration_number && (
                                        <div className="text-[10px] text-zinc-500 font-normal">
                                          Reg: {rec.registration_number}
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 font-medium text-zinc-200">
                                      {rec.student_name}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                                          isPresent
                                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                            : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                                        }`}
                                      >
                                        {isPresent ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                                        <span>{rec.status}</span>
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-zinc-400 font-mono text-[11px]">
                                      {rec.evidence_count > 0 ? (
                                        <span className="text-zinc-300">
                                          {rec.evidence_count} photo(s){" "}
                                          {rec.max_confidence ? `(${(rec.max_confidence * 100).toFixed(0)}%)` : ""}
                                        </span>
                                      ) : (
                                        <span className="text-zinc-500 italic">No match</span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 text-right text-zinc-500 text-[11px]">
                                      {rec.is_manually_edited ? (
                                        <span className="text-amber-400 font-medium">Faculty Edit</span>
                                      ) : (
                                        <span>Auto</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* VIEW MODE 2: TAKE NEW ATTENDANCE */}
          {viewMode === "take_attendance" && (
            <div className="p-6 rounded-2xl bg-zinc-900/60 border border-white/[0.08] space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-indigo-400" />
                  <h4 className="text-sm font-bold text-white">Take Classroom Attendance</h4>
                </div>
                <button
                  onClick={() => {
                    setViewMode("history");
                    updateUrlParams({
                      faculty_id: selectedFacultyId,
                      allocation_id: selectedClass.allocation_id,
                      date: effectiveDate,
                      mode: "history",
                    });
                  }}
                  className="text-xs text-zinc-400 hover:text-white"
                >
                  &larr; Back to Records
                </button>
              </div>

              {/* 2nd-Class-of-Day Warning Pill */}
              {duplicateWarning?.warning_message && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2.5">
                  <Clock className="w-4 h-4 flex-shrink-0 text-amber-400" />
                  <div>
                    <span className="font-semibold">{duplicateWarning.warning_message}</span>
                    <span className="text-amber-400/80 ml-1.5 font-mono">
                      (Session #{duplicateWarning.next_session_number})
                    </span>
                  </div>
                </div>
              )}

              {/* Session Parameters: Weight Selector */}
              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs font-semibold text-zinc-300">Session Weight</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAttendanceWeight(1)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      attendanceWeight === 1
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "bg-white/[0.04] text-zinc-400 hover:text-white"
                    }`}
                  >
                    1 hr (Lecture)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttendanceWeight(2)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      attendanceWeight === 2
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "bg-white/[0.04] text-zinc-400 hover:text-white"
                    }`}
                  >
                    2 hrs (Lab / Block)
                  </button>
                </div>
              </div>

              {/* Multi-Angle Photo Upload Zone */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-300">
                    Classroom Photos (1-4 multi-angle views)
                  </label>
                  <span className="text-[11px] text-zinc-500">{selectedFiles.length} selected</span>
                </div>

                <div className="border border-dashed border-white/[0.12] hover:border-indigo-500/50 rounded-2xl p-6 text-center bg-zinc-950/40 transition">
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    id="classroom-photos"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <label htmlFor="classroom-photos" className="cursor-pointer space-y-2 block">
                    <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center mx-auto text-indigo-400">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div className="text-xs font-medium text-zinc-200">
                      Upload or drag &amp; drop classroom photos
                    </div>
                    <p className="text-[11px] text-zinc-500">
                      Supports front, left, and right camera angles
                    </p>
                  </label>
                </div>

                {/* Selected File Badges / Previews */}
                {selectedFiles.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    {selectedFiles.map((file, idx) => {
                      const objectUrl = URL.createObjectURL(file);
                      return (
                        <div
                          key={idx}
                          className="group relative rounded-xl overflow-hidden border border-white/[0.08] bg-zinc-900/60 aspect-video flex flex-col justify-end"
                        >
                          <img
                            src={objectUrl}
                            alt={`Classroom Angle ${idx + 1}`}
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
                          <div className="relative p-2 flex items-center justify-between z-10">
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-black/60 text-indigo-300 border border-white/10">
                              Angle #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setPreviewUploadFile({ file, url: objectUrl, index: idx })}
                                className="p-1 rounded-md bg-black/60 hover:bg-black/90 text-zinc-300 hover:text-white transition cursor-pointer"
                                title="Enlarge preview"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFile(idx)}
                                className="p-1 rounded-md bg-black/60 hover:bg-rose-600/80 text-zinc-300 hover:text-white transition cursor-pointer"
                                title="Remove photo"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Action Button */}
              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-end gap-2.5">
                <button
                  onClick={() => {
                    setViewMode("history");
                    updateUrlParams({
                      faculty_id: selectedFacultyId,
                      allocation_id: selectedClass.allocation_id,
                      date: effectiveDate,
                      mode: "history",
                    });
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRunProcessing}
                  disabled={isProcessing || selectedFiles.length === 0}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer shadow-md shadow-indigo-600/30"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing Recognition...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" />
                      <span>Run Attendance Recognition</span>
                    </>
                  )}
                </button>
              </div>

              {/* Progress Toast */}
              {isProcessing && (
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-300 flex items-center gap-2.5 animate-pulse">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                  <span>{processingStatus}</span>
                </div>
              )}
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

      {/* Uploaded File Fullscreen Preview Modal */}
      {previewUploadFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setPreviewUploadFile(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-zinc-950 border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-zinc-900/60">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-600/30 text-indigo-300 border border-indigo-500/30">
                  Angle #{previewUploadFile.index + 1}
                </span>
                <span className="text-sm font-medium text-white truncate max-w-md">
                  {previewUploadFile.file.name}
                </span>
                <span className="text-xs text-zinc-400">
                  ({(previewUploadFile.file.size / (1024 * 1024)).toFixed(2)} MB)
                </span>
              </div>
              <button
                onClick={() => setPreviewUploadFile(null)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 bg-black flex items-center justify-center max-h-[75vh] overflow-hidden">
              <img
                src={previewUploadFile.url}
                alt="Enlarged Classroom Preview"
                className="max-h-[72vh] w-auto object-contain rounded-lg shadow-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Historical Session Photos Modal */}
      {viewingPhotosSession && viewingPhotosSession.photos && viewingPhotosSession.photos.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setViewingPhotosSession(null)}
        >
          <div
            className="relative max-w-5xl w-full bg-zinc-950 border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-zinc-900/60 flex-wrap gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-semibold text-white">
                    Class Attendance Evidence Photos
                  </h3>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/[0.06] text-zinc-300">
                    {viewingPhotosSession.session_date}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Inspection of submitted multi-angle classroom photos and AI face detection overlays
                </p>
              </div>

              <div className="flex items-center gap-2">
                {/* Switcher: Annotated vs Raw */}
                <div className="flex rounded-lg bg-zinc-900 border border-white/10 p-0.5 text-xs">
                  <button
                    onClick={() => setActivePhotoTab("annotated")}
                    className={`px-3 py-1 rounded-md font-medium transition cursor-pointer ${
                      activePhotoTab === "annotated"
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    AI Detection Boxes
                  </button>
                  <button
                    onClick={() => setActivePhotoTab("raw")}
                    className={`px-3 py-1 rounded-md font-medium transition cursor-pointer ${
                      activePhotoTab === "raw"
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    Original Raw Photo
                  </button>
                </div>

                <button
                  onClick={() => setViewingPhotosSession(null)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Sub-bar: Angle Selector and Info */}
            <div className="px-4 py-2 border-b border-white/[0.06] bg-zinc-900/30 flex items-center justify-between flex-wrap gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-zinc-400 font-medium mr-1">Camera Angles:</span>
                {viewingPhotosSession.photos.map((p, pIdx) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPhotoIdx(pIdx)}
                    className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer flex items-center gap-1 ${
                      selectedPhotoIdx === pIdx
                        ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-bold"
                        : "bg-white/[0.04] text-zinc-400 hover:text-zinc-200 border border-white/[0.06]"
                    }`}
                  >
                    <span>Angle #{p.photo_order || pIdx + 1}</span>
                    <span className="text-[10px] text-zinc-400">({p.faces_detected} faces)</span>
                  </button>
                ))}
              </div>

              {viewingPhotosSession.photos[selectedPhotoIdx] && (
                <div className="flex items-center gap-3 text-zinc-300">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-semibold">
                    <Check className="w-3 h-3" />
                    {viewingPhotosSession.photos[selectedPhotoIdx].faces_detected} Faces Detected
                  </span>
                  {(() => {
                    const currentPhoto = viewingPhotosSession.photos[selectedPhotoIdx];
                    const photoPath =
                      activePhotoTab === "annotated" && currentPhoto.annotated_image_path
                        ? currentPhoto.annotated_image_path
                        : currentPhoto.raw_image_path;
                    const fullUrl = getMediaUrl(photoPath);
                    return fullUrl ? (
                      <a
                        href={fullUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300 underline font-medium"
                      >
                        <Maximize2 className="w-3 h-3" />
                        Full Resolution
                      </a>
                    ) : null;
                  })()}
                </div>
              )}
            </div>

            {/* Photo Display Viewport */}
            <div className="p-4 bg-black flex items-center justify-center min-h-[420px] max-h-[72vh] overflow-auto">
              {(() => {
                const currentPhoto = viewingPhotosSession.photos[selectedPhotoIdx] || viewingPhotosSession.photos[0];
                if (!currentPhoto) return <div className="text-zinc-500 text-xs">No photo available</div>;

                const photoPath =
                  activePhotoTab === "annotated" && currentPhoto.annotated_image_path
                    ? currentPhoto.annotated_image_path
                    : currentPhoto.raw_image_path;
                const fullUrl = getMediaUrl(photoPath);

                if (!fullUrl) {
                  return <div className="text-zinc-500 text-xs">Photo URL not found</div>;
                }

                return (
                  <div className="relative group max-w-full">
                    <img
                      src={fullUrl}
                      alt={`Class Session Angle ${selectedPhotoIdx + 1}`}
                      className="max-h-[68vh] w-auto object-contain rounded-xl border border-white/10 shadow-2xl"
                    />
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
