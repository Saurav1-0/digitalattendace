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
  FacultyUser,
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
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlFacId = params.get("faculty_id");
      if (urlFacId) return urlFacId;
    }
    return "prof.sharma";
  });
  const [classes, setClasses] = useState<FacultyAllocation[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active Subject Selection
  const [selectedClass, setSelectedClass] = useState<FacultyAllocation | null>(null);
  const [viewMode, setViewMode] = useState<"history" | "take_attendance">(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "take_attendance") {
        return "take_attendance";
      }
    }
    return "history";
  });

  // Date-wise Attendance History State
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlDate = params.get("date");
      if (urlDate && /^\d{4}-\d{2}-\d{2}$/.test(urlDate)) {
        return urlDate;
      }
    }
    return "";
  });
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
        const facs = await fetchFacultyList("CUR");
        if (isMounted && facs.length > 0) {
          setFacultyMembers(facs);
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

          // Restore class from URL if present
          const params = new URLSearchParams(window.location.search);
          const urlAllocId = params.get("allocation_id");
          if (urlAllocId) {
            const matched = fetched?.find((c) => c.allocation_id === urlAllocId);
            if (matched) {
              setSelectedClass(matched);
            }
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
    // 27 days back + today
    for (let i = 27; i >= 0; i--) {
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

    return list.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  };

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
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-white tracking-tight">Faculty Attendance Portal</h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Institutional College Portal
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Manage attendance, review daily class records, and verify sessions for your assigned curriculum.
            </p>
          </div>
        </div>

        {/* Faculty Switcher */}
        <div className="flex items-center gap-2 bg-zinc-800/80 p-2 rounded-xl border border-zinc-700/60 text-xs">
          <span className="text-zinc-400 font-medium pl-1">Faculty:</span>
          <select
            value={selectedFacultyId}
            onChange={(e) => handleSwitchFaculty(e.target.value)}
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

      {/* Main View: Class Selection Cards vs Active Subject Portal */}
      {!selectedClass ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">
                Assigned Subjects for {currentFaculty ? currentFaculty.full_name : "Faculty"}
              </h3>
              <p className="text-xs text-zinc-400">
                Select an assigned subject to view date-wise historical attendance records or mark a new session.
              </p>
            </div>
            <span className="text-xs text-zinc-500 font-mono">Academic Session 2026-2027</span>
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
                  className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 transition-all group flex flex-col justify-between space-y-4 shadow-sm"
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
                    <button
                      onClick={() => handleSelectClass(cls)}
                      className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-emerald-600 hover:text-white text-zinc-200 text-xs font-semibold transition cursor-pointer border border-zinc-700/60 hover:border-emerald-500"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>View Records & Mark Attendance</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Selected Subject Portal (History + Take Attendance) */
        <div className="space-y-6">
          {/* Active Subject Header */}
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-500/20">
                  {selectedClass.subject_code}
                </span>
                <h3 className="text-lg font-bold text-white">{selectedClass.subject_name}</h3>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Semester {selectedClass.semester} &bull; Section {selectedClass.section_name} ({selectedClass.academic_year})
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
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  viewMode === "history"
                    ? "bg-zinc-800 text-white border border-zinc-700 shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <History className="w-3.5 h-3.5 text-emerald-400" />
                <span>Attendance Records</span>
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
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  viewMode === "take_attendance"
                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                    : "bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 border border-emerald-500/30"
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>+ Take Attendance</span>
              </button>

              <button
                onClick={handleReturnToSubjectList}
                className="px-3 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 transition cursor-pointer ml-1"
                title="Back to subject list"
              >
                &larr; Switch Subject
              </button>
            </div>
          </div>

          {/* VIEW MODE 1: HISTORICAL ATTENDANCE DATE-WISE */}
          {viewMode === "history" && (
            <div className="space-y-6">
              {/* Horizontal Scroll of Dates */}
              <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-white">Select Attendance Date</span>
                    <span className="text-[10px] text-zinc-500 hidden sm:inline">
                      (Scroll horizontally to select past dates)
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSelectDate(getTodayStr())}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                        mounted && effectiveDate === getTodayStr()
                          ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30 font-semibold"
                          : "bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border-zinc-700"
                      }`}
                    >
                      Today
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => scrollDates(-240)}
                        className="p-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer border border-zinc-700/60"
                        title="Scroll Left"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => scrollDates(240)}
                        className="p-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer border border-zinc-700/60"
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
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                      <span>Loading calendar dates...</span>
                    </div>
                  ) : (
                    datePills.map((p) => {
                      const isSelected = p.dateStr === effectiveDate;
                      return (
                        <button
                          key={p.dateStr}
                          onClick={() => handleSelectDate(p.dateStr)}
                          className={`flex-shrink-0 flex flex-col items-center justify-center w-16 py-2.5 px-1.5 rounded-xl transition cursor-pointer border relative ${
                            isSelected
                              ? "bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/20 font-bold"
                              : p.hasData
                              ? "bg-zinc-800/90 hover:bg-zinc-800 text-zinc-200 border-emerald-500/40"
                              : "bg-zinc-950/60 hover:bg-zinc-800/60 text-zinc-400 border-zinc-800"
                          }`}
                        >
                          {/* Dot indicator for dates with attendance records */}
                          {p.hasData && (
                            <span
                              className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
                                isSelected ? "bg-white animate-pulse" : "bg-emerald-400"
                              }`}
                              title="Attendance recorded on this date"
                            />
                          )}

                          <span className={`text-[10px] uppercase font-medium ${isSelected ? "text-emerald-100" : "text-zinc-500"}`}>
                            {p.dayName}
                          </span>
                          <span className="text-base font-mono font-bold leading-tight my-0.5">
                            {p.dayNum}
                          </span>
                          <span className={`text-[10px] ${isSelected ? "text-emerald-100" : "text-zinc-400"}`}>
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
                <div className="p-12 text-center text-zinc-400 text-xs flex items-center justify-center gap-2 bg-zinc-900 border border-zinc-800 rounded-2xl">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  <span>Loading attendance records for {effectiveDate}...</span>
                </div>
              ) : dateSessions.length === 0 ? (
                /* No Attendance Taken on Selected Date */
                <div className="p-10 rounded-2xl bg-zinc-900 border border-dashed border-zinc-800 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-zinc-500 mx-auto">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-base font-bold text-white">
                      No Attendance Recorded on {effectiveDate}
                    </h4>
                    <p className="text-xs text-zinc-400 max-w-md mx-auto">
                      No classroom sessions were registered for {selectedClass.subject_code} on this date.
                      You can mark attendance now or select another date from the calendar above.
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
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition shadow-md shadow-emerald-600/10 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Mark Attendance for Today</span>
                  </button>
                </div>
              ) : (
                /* Attendance Records List on Selected Date */
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Sessions Recorded on {effectiveDate}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {dateSessions.length} session(s)
                        </span>
                      </h4>
                      <p className="text-xs text-zinc-400">
                        Verified student roll calls and facial detection audits for this class session.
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
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-400 text-xs font-semibold border border-zinc-700 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Take Another Session Today</span>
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
                        className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden shadow-sm space-y-4 p-6"
                      >
                        {/* Session Stats Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                                Session #{session.session_number_of_day}
                              </span>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                                Weight: {session.attendance_weight} hr(s)
                              </span>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                {session.status}
                              </span>
                            </div>
                            {session.verified_at && (
                              <p className="text-[11px] text-zinc-500 mt-1">
                                Verified: {new Date(session.verified_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              </p>
                            )}
                          </div>

                          {/* Quick Counters */}
                          <div className="flex items-center gap-2">
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 border border-zinc-700">
                              Enrolled: <strong>{total}</strong>
                            </span>
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              Present: <strong>{present}</strong>
                            </span>
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20">
                              Absent: <strong>{absent}</strong>
                            </span>
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-mono font-bold">
                              {pct}%
                            </span>
                          </div>
                        </div>

                        {/* Students Table */}
                        <div className="overflow-x-auto rounded-xl border border-zinc-800">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-zinc-800/60 uppercase text-zinc-400 text-[10px] border-b border-zinc-800">
                              <tr>
                                <th className="py-2.5 px-3">Roll / Reg No</th>
                                <th className="py-2.5 px-3">Student Name</th>
                                <th className="py-2.5 px-3">Attendance Status</th>
                                <th className="py-2.5 px-3">Biometric Evidence</th>
                                <th className="py-2.5 px-3 text-right">Audit</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800/60">
                              {session.records.map((rec) => {
                                const isPresent = rec.status === "PRESENT";
                                return (
                                  <tr key={rec.id} className="hover:bg-zinc-800/30 transition">
                                    <td className="py-2.5 px-3 font-mono text-white">
                                      <div className="font-bold">
                                        {rec.roll_number || rec.registration_number || "—"}
                                      </div>
                                      {rec.roll_number && rec.registration_number && (
                                        <div className="text-[10px] text-zinc-500 font-normal">
                                          Reg: {rec.registration_number}
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 font-semibold text-zinc-200">
                                      {rec.student_name}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span
                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold ${
                                          isPresent
                                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                            : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                                        }`}
                                      >
                                        {isPresent ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                                        <span>{rec.status}</span>
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-zinc-400 font-mono">
                                      {rec.evidence_count > 0 ? (
                                        <span className="text-zinc-300">
                                          {rec.evidence_count} face photo(s){" "}
                                          {rec.max_confidence ? `(${(rec.max_confidence * 100).toFixed(0)}%)` : ""}
                                        </span>
                                      ) : (
                                        <span className="text-zinc-500 italic">No face detected</span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 text-right text-zinc-500 text-[11px]">
                                      {rec.is_manually_edited ? (
                                        <span className="text-amber-400 font-medium">Faculty Edit</span>
                                      ) : (
                                        <span>Auto Match</span>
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
            <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  <Camera className="w-5 h-5 text-emerald-400" />
                  <h4 className="text-base font-bold text-white">Take Classroom Attendance</h4>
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
                      Wide angle left, front, right coverage supported for accurate classroom verification.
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
                  onClick={() => {
                    setViewMode("history");
                    updateUrlParams({
                      faculty_id: selectedFacultyId,
                      allocation_id: selectedClass.allocation_id,
                      date: effectiveDate,
                      mode: "history",
                    });
                  }}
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
