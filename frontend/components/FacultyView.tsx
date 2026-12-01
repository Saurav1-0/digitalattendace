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
  Trash2,
  Video,
  SwitchCamera,
  Aperture,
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
  deleteAttendanceSession,
  fetchSessionDates,
  fetchSessionHistory,
  fetchColleges,
  FacultyUser,
  getMediaUrl,
} from "../lib/api";
import { compressImageForUpload } from "../lib/imageUtils";
import { getTodayIST, formatTimeIST, getOrdinal } from "../lib/dateUtils";
import AttendanceReviewModal from "./AttendanceReviewModal";

const emptySubscribe = () => () => {};

const getTodayStr = (): string => getTodayIST();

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
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);

  // Photo Viewer Modals State
  const [viewingPhotosSession, setViewingPhotosSession] = useState<SessionHistoryItem | null>(null);
  const [activePhotoTab, setActivePhotoTab] = useState<"annotated" | "raw">("annotated");
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState<number>(0);
  const [previewUploadFile, setPreviewUploadFile] = useState<{ file: File; url: string; index: number } | null>(null);

  // Real-time Multi-Shot Live Camera State
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraFacingMode, setCameraFacingMode] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedShots, setCapturedShots] = useState<{ file: File; url: string }[]>([]);
  const [shutterFlash, setShutterFlash] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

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

  // 4. Refresh second-time attendance check whenever selectedClass or take_attendance mode opens
  useEffect(() => {
    let isMounted = true;
    async function refreshDuplicateStatus() {
      if (!selectedClass) {
        setDuplicateWarning(null);
        return;
      }
      try {
        const res = await checkSessionDuplicate(selectedClass.allocation_id, getTodayStr());
        if (isMounted) setDuplicateWarning(res);
      } catch {
        // Ignore transient check failures
      }
    }
    if (viewMode === "take_attendance" || selectedClass) {
      refreshDuplicateStatus();
    }
    return () => {
      isMounted = false;
    };
  }, [selectedClass, viewMode]);

  // Cleanup active camera stream on component unmount
  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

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
      const checkRes = await checkSessionDuplicate(cls.allocation_id, getTodayStr());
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

    const todayIstStr = getTodayIST();
    const [tY, tM, tD] = todayIstStr.split("-").map(Number);

    // 0 to 27 days back in India Standard Time: Today (i=0) down to past dates
    for (let i = 0; i <= 27; i++) {
      const d = new Date(Date.UTC(tY, tM - 1, tD - i));
      const dateStr = d.toISOString().slice(0, 10);
      list.push({
        dateStr,
        dayName: d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }),
        dayNum: d.getUTCDate(),
        monthName: d.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }),
        isToday: i === 0,
        hasData: sessionDates.includes(dateStr),
      });
    }

    // Include older dates if session records exist further back
    for (const dStr of sessionDates) {
      if (!list.some((item) => item.dateStr === dStr)) {
        const [y, m, dayNum] = dStr.split("-").map(Number);
        const d = new Date(Date.UTC(y, m - 1, dayNum));
        list.push({
          dateStr: dStr,
          dayName: d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }),
          dayNum: d.getUTCDate(),
          monthName: d.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }),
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

  // Take Attendance File handlers with automatic client-side compression
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const incoming = Array.from(e.target.files);
      e.target.value = ""; // allow capturing/selecting repeatedly
      setIsProcessing(true);
      setProcessingStatus("Optimizing classroom photo resolutions...");
      try {
        const compressed = await Promise.all(
          incoming.map((file) => compressImageForUpload(file, 1920, 0.85))
        );
        setSelectedFiles((prev) => [...prev, ...compressed]);
      } catch (err) {
        console.warn("Image optimization warning:", err);
        setSelectedFiles((prev) => [...prev, ...incoming]);
      } finally {
        setIsProcessing(false);
        setProcessingStatus("");
      }
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Real-time multi-shot camera handlers
  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
  };

  const startCameraStream = async (facing: "environment" | "user") => {
    stopCameraStream();
    setCameraError(null);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Live browser camera is unavailable on this device/context. Please use 'Device Camera' or 'Upload Files' instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Camera permission denied or device unavailable.";
      setCameraError(`Unable to access camera (${msg}). You can still use 'Device Camera' or 'Upload Files'.`);
    }
  };

  const openLiveCamera = async () => {
    setIsCameraOpen(true);
    setCapturedShots([]);
    await startCameraStream(cameraFacingMode);
  };

  const closeLiveCamera = () => {
    stopCameraStream();
    capturedShots.forEach((shot) => URL.revokeObjectURL(shot.url));
    setCapturedShots([]);
    setIsCameraOpen(false);
    setCameraError(null);
  };

  const switchCameraFacing = async () => {
    const nextFacing = cameraFacingMode === "environment" ? "user" : "environment";
    setCameraFacingMode(nextFacing);
    await startCameraStream(nextFacing);
  };

  const captureLiveShot = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const maxDim = 1920;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      if (width > height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 160);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const shotName = `camera_shot_${Date.now()}_${capturedShots.length + 1}.jpg`;
        const file = new File([blob], shotName, { type: "image/jpeg", lastModified: Date.now() });
        const url = URL.createObjectURL(blob);
        setCapturedShots((prev) => [...prev, { file, url }]);
      },
      "image/jpeg",
      0.88
    );
  };

  const removeCapturedShot = (idx: number) => {
    setCapturedShots((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const commitCapturedShots = () => {
    if (capturedShots.length > 0) {
      const newFiles = capturedShots.map((s) => s.file);
      setSelectedFiles((prev) => [...prev, ...newFiles]);
    }
    stopCameraStream();
    capturedShots.forEach((shot) => URL.revokeObjectURL(shot.url));
    setCapturedShots([]);
    setIsCameraOpen(false);
  };

  const handleRunProcessing = async () => {
    if (!selectedClass) return;
    if (selectedFiles.length === 0) {
      setError("Please select or capture at least 1 classroom photo.");
      return;
    }

    // Double-check if attendance is being taken multiple times today (2nd, 3rd, etc.) and notify explicitly
    if (duplicateWarning?.already_taken_today) {
      const nextNum = duplicateWarning.next_session_number;
      const count = duplicateWarning.count_today;
      const proceed = window.confirm(
        `Repeat Attendance Notice (${getOrdinal(nextNum)} Session Today):\nAttendance has already been recorded ${count} time${count > 1 ? "s" : ""} today for ${selectedClass.subject_code} (Sec ${selectedClass.section_name}).\n\nDo you want to proceed and record Session #${nextNum}?`
      );
      if (!proceed) return;
    }

    setIsProcessing(true);
    setError(null);
    setProcessingStatus("Preparing & compressing classroom photos...");

    try {
      const formData = new FormData();
      formData.append("allocation_id", selectedClass.allocation_id);
      formData.append("attendance_weight", String(attendanceWeight));
      formData.append("session_number_of_day", String(duplicateWarning?.next_session_number || 1));
      formData.append("session_date", getTodayStr());

      // Guarantee all files are safely downscaled before network transmission
      const optimizedFiles = await Promise.all(
        selectedFiles.map((file) => compressImageForUpload(file, 1920, 0.85))
      );

      optimizedFiles.forEach((file) => {
        formData.append("files", file);
      });

      setProcessingStatus("Uploading & detecting faces with biometric engine...");
      const summary = await processAttendanceSession(formData);

      setIsProcessing(false);
      setActiveSessionSummary(summary);
    } catch (err: unknown) {
      setIsProcessing(false);
      setError(err instanceof Error ? err.message : "Failed to process attendance photos.");
    }
  };

  const handleDeleteSession = async (session: SessionHistoryItem) => {
    if (!selectedClass) return;
    const confirmed = window.confirm(
      `Delete Session #${session.session_number_of_day} (${session.session_date})? All attendance records and photos for this session will be permanently removed.`
    );
    if (!confirmed) return;

    setDeletingSessionId(session.session_id);
    setError(null);
    try {
      await deleteAttendanceSession(session.session_id);
      setSuccessMessage(`Session #${session.session_number_of_day} (${session.session_date}) deleted.`);

      // Refresh dates, current date sessions, and duplicate check count
      const [updatedDates, updatedSessions, checkRes] = await Promise.all([
        fetchSessionDates(selectedClass.allocation_id),
        fetchSessionHistory(selectedClass.allocation_id, effectiveDate),
        checkSessionDuplicate(selectedClass.allocation_id, getTodayStr()).catch(() => null),
      ]);
      setSessionDates(updatedDates);
      setDateSessions(updatedSessions);
      if (checkRes) setDuplicateWarning(checkRes);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete attendance session.");
    } finally {
      setDeletingSessionId(null);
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

      // Refresh dates, history, and duplicate count on today's date
      const todayStr = getTodayStr();
      const [updatedDates, updatedSessions, checkRes] = await Promise.all([
        fetchSessionDates(selectedClass.allocation_id),
        fetchSessionHistory(selectedClass.allocation_id, todayStr),
        checkSessionDuplicate(selectedClass.allocation_id, todayStr).catch(() => null),
      ]);
      setSessionDates(updatedDates);
      setSelectedDate(todayStr);
      setDateSessions(updatedSessions);
      if (checkRes) setDuplicateWarning(checkRes);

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
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 flex-shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-zinc-900 tracking-tight">Faculty Attendance</h2>
            <p className="text-xs text-zinc-500">Classroom attendance sessions and student records</p>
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
              className="px-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-zinc-900 font-medium text-xs focus:outline-none focus:border-indigo-500 cursor-pointer"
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
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-500/30 text-emerald-700 flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-3 text-xs sm:text-sm font-medium">
            <CheckCircle className="w-5 h-5 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-zinc-500 hover:text-zinc-900 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-500/30 text-rose-700 flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-3 text-xs sm:text-sm font-medium">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-zinc-500 hover:text-zinc-900 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main View: Class Selection Cards vs Active Subject Portal */}
      {!selectedClass ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-200 pb-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-600" />
                <span>Assigned Classes ({classes.length})</span>
              </h3>
              <p className="text-xs text-zinc-500">
                Classes allocated to {currentFaculty?.full_name || "Faculty"}. Select a class below to inspect records or take attendance.
              </p>
            </div>
            <span className="text-[11px] font-mono text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200 self-start sm:self-auto">
              {currentFaculty?.full_name || "Faculty"}
            </span>
          </div>

          {loadingClasses ? (
            <div className="p-12 text-center text-zinc-500 text-xs flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Loading assigned classes...</span>
            </div>
          ) : classes.length === 0 ? (
            <div className="p-8 rounded-2xl bg-zinc-50 border border-dashed border-zinc-200 text-center space-y-2">
              <ShieldAlert className="w-8 h-8 text-amber-700 mx-auto" />
              <h4 className="text-sm font-bold text-zinc-900">No Classes Allocated</h4>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                No classes are currently assigned to {currentFaculty?.full_name}. Contact HOD for subject allocation.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {classes.map((cls) => (
                <div
                  key={cls.allocation_id}
                  onClick={() => handleSelectClass(cls)}
                  className="p-5 rounded-2xl bg-white border border-zinc-200 hover:border-indigo-500/50 hover:bg-zinc-50 transition-all duration-200 group flex flex-col justify-between space-y-4 shadow-sm cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200">
                        {cls.subject_code}
                      </span>
                      <span className="text-[11px] text-zinc-500 font-medium bg-zinc-100 px-2 py-0.5 rounded border border-zinc-200">
                        Sem {cls.semester} &bull; Sec {cls.section_name}
                      </span>
                    </div>
                    <h4 className="text-base font-semibold text-zinc-900 group-hover:text-indigo-700 transition">
                      {cls.subject_name}
                    </h4>
                    <p className="text-xs text-zinc-500 mt-1">
                      Academic Year: {cls.academic_year || "Current"}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-zinc-200 flex items-center justify-between text-xs">
                    <span className="text-indigo-600 font-medium group-hover:text-indigo-700 flex items-center gap-1.5 transition">
                      <History className="w-3.5 h-3.5" />
                      <span>Open Attendance</span>
                    </span>
                    <span className="text-zinc-500 group-hover:text-zinc-700 group-hover:translate-x-1 transition-transform">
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
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={handleReturnToSubjectList}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 hover:text-zinc-900 bg-zinc-100 hover:bg-white/[0.1] border border-zinc-200 transition cursor-pointer mr-1"
                  title="Back to all assigned classes"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-indigo-600" />
                  <span>All Classes</span>
                </button>
                <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                  {selectedClass.subject_code}
                </span>
                <h3 className="text-base font-bold text-zinc-900">{selectedClass.subject_name}</h3>
              </div>
              <p className="text-xs text-zinc-500 pl-1">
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
                    : "text-zinc-500 hover:text-zinc-900 bg-zinc-100 border border-zinc-200"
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
                    : "bg-zinc-100 text-zinc-700 hover:text-zinc-900 hover:bg-zinc-200 border border-zinc-200"
                }`}
              >
                <Camera className={`w-3.5 h-3.5 ${viewMode === "take_attendance" ? "text-white" : "text-indigo-600"}`} />
                <span>+ Take Attendance</span>
              </button>
            </div>
          </div>

          {/* VIEW MODE 1: HISTORICAL ATTENDANCE DATE-WISE */}
          {viewMode === "history" && (
            <div className="space-y-5">
              {/* Horizontal Scroll of Dates */}
              <div className="p-4 rounded-2xl bg-white border border-zinc-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-indigo-600" />
                    <span className="text-xs font-bold text-zinc-900">Attendance Date</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleSelectDate(getTodayStr())}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                        mounted && effectiveDate === getTodayStr()
                          ? "bg-indigo-100 text-indigo-700 border-indigo-300 font-semibold"
                          : "bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-200"
                      }`}
                    >
                      Today
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => scrollDates(-240)}
                        className="p-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900 transition cursor-pointer border border-zinc-200"
                        title="Scroll Left"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => scrollDates(240)}
                        className="p-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-500 hover:text-zinc-900 transition cursor-pointer border border-zinc-200"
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
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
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
                              ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-300"
                              : p.hasData
                              ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300"
                              : "bg-zinc-50 hover:bg-white text-zinc-500 border-zinc-200"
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
                              isSelected ? "text-indigo-100" : p.isToday ? "text-indigo-600" : "text-zinc-500"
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
                                ? "text-indigo-700 font-bold"
                                : "text-zinc-500"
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
                <div className="p-10 text-center text-zinc-500 text-xs flex items-center justify-center gap-2 bg-zinc-50 border border-zinc-200 rounded-2xl">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                  <span>Loading records for {effectiveDate}...</span>
                </div>
              ) : dateSessions.length === 0 ? (
                /* No Attendance Taken on Selected Date */
                <div className="p-8 rounded-2xl bg-white/30 border border-dashed border-zinc-200 text-center space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-500 mx-auto">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="text-sm font-semibold text-zinc-900">
                      No Records on {effectiveDate}
                    </h4>
                    <p className="text-xs text-zinc-500">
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
                      <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                        <span>Sessions ({dateSessions.length})</span>
                        <span className="text-xs text-zinc-500 font-normal">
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
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-indigo-700 text-xs font-semibold border border-zinc-200 transition cursor-pointer"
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
                        className="rounded-2xl bg-white border border-zinc-200 overflow-hidden shadow-sm space-y-4 p-5"
                      >
                        {/* Session Stats Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-200">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-zinc-900 uppercase tracking-wider font-mono">
                                Session #{session.session_number_of_day}
                              </span>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200">
                                Count: {session.attendance_weight} Class{session.attendance_weight > 1 ? "es" : ""}
                              </span>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {session.status}
                              </span>
                            </div>
                            {session.verified_at && (
                              <p className="text-[11px] text-zinc-500 mt-0.5">
                                Verified: {formatTimeIST(session.verified_at)}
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
                                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-300 text-xs font-semibold transition cursor-pointer"
                                title="View classroom photos and face detection boxes"
                              >
                                <Camera className="w-3.5 h-3.5 text-indigo-600" />
                                <span>Class Photos ({session.photos.length})</span>
                              </button>
                            )}
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-700 border border-zinc-200">
                              Total: <strong>{total}</strong>
                            </span>
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                              Present: <strong>{present}</strong>
                            </span>
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-medium">
                              Absent: <strong>{absent}</strong>
                            </span>
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200 font-mono font-bold">
                              {pct}%
                            </span>
                            <button
                              onClick={() => handleDeleteSession(session)}
                              disabled={deletingSessionId === session.session_id}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                              title="Delete this attendance session"
                            >
                              {deletingSessionId === session.session_id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                              <span className="hidden sm:inline">Delete</span>
                            </button>
                          </div>
                        </div>

                        {/* Students Table */}
                        <div className="overflow-x-auto rounded-xl border border-zinc-200">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-white/[0.03] uppercase text-zinc-500 text-[10px] border-b border-zinc-200">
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
                                  <tr key={rec.id} className="hover:bg-zinc-50/50 transition">
                                    <td className="py-2.5 px-3 font-mono text-zinc-900">
                                      <div className="font-semibold">
                                        {rec.roll_number || rec.registration_number || "—"}
                                      </div>
                                      {rec.roll_number && rec.registration_number && (
                                        <div className="text-[10px] text-zinc-500 font-normal">
                                          Reg: {rec.registration_number}
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 font-medium text-zinc-800">
                                      {rec.student_name}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                                          isPresent
                                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                            : "bg-rose-50 text-rose-700 border border-rose-200"
                                        }`}
                                      >
                                        {isPresent ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                                        <span>{rec.status}</span>
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 text-zinc-500 font-mono text-[11px]">
                                      {rec.evidence_count > 0 ? (
                                        <span className="text-zinc-700">
                                          {rec.evidence_count} photo(s){" "}
                                          {rec.max_confidence ? `(${(rec.max_confidence * 100).toFixed(0)}%)` : ""}
                                        </span>
                                      ) : (
                                        <span className="text-zinc-500 italic">No match</span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 text-right text-zinc-500 text-[11px]">
                                      {rec.is_manually_edited ? (
                                        <span className="text-amber-700 font-medium">Faculty Edit</span>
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
            <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-indigo-600" />
                  <h4 className="text-sm font-bold text-zinc-900">Take Classroom Attendance</h4>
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
                  className="text-xs text-zinc-500 hover:text-zinc-900"
                >
                  &larr; Back to Records
                </button>
              </div>

              {/* Repeat-Attendance-of-Day Notification Banner */}
              {duplicateWarning?.already_taken_today && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-3 shadow-xs">
                  <ShieldAlert className="w-5 h-5 flex-shrink-0 text-amber-600 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-bold text-amber-950 flex items-center gap-2 flex-wrap">
                      <span>Repeat Attendance Notice</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-200/70 text-amber-900 border border-amber-300">
                        {getOrdinal(duplicateWarning.next_session_number)} Session Today (Session #{duplicateWarning.next_session_number})
                      </span>
                    </div>
                    <p className="text-amber-800 leading-relaxed">
                      {duplicateWarning.warning_message ||
                        `Attendance has already been recorded ${duplicateWarning.count_today} time${duplicateWarning.count_today > 1 ? "s" : ""} today for this class.`}
                    </p>
                  </div>
                </div>
              )}

              {/* Session Parameters: Classes Weight Selector */}
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs font-semibold text-zinc-700">Classes Count for this Session</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAttendanceWeight(1)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      attendanceWeight === 1
                        ? "bg-indigo-600 text-white shadow-xs font-bold"
                        : "bg-white text-zinc-600 hover:text-zinc-900 border border-zinc-200"
                    }`}
                  >
                    1 Class (Single Period)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttendanceWeight(2)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      attendanceWeight === 2
                        ? "bg-indigo-600 text-white shadow-xs font-bold"
                        : "bg-white text-zinc-600 hover:text-zinc-900 border border-zinc-200"
                    }`}
                  >
                    2 Classes (Double / Lab Block)
                  </button>
                </div>
              </div>

              {/* Multi-Angle Photo Capture & Upload Zone */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-700">
                    Classroom Photos (Take live photos or upload multiple angles)
                  </label>
                  <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    {selectedFiles.length} photo{selectedFiles.length === 1 ? "" : "s"} ready
                  </span>
                </div>

                {/* Action Options: Real-Time Live Camera + Native Camera + File Upload */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* 1. Real-Time Multi-Shot Live Camera */}
                  <button
                    type="button"
                    onClick={openLiveCamera}
                    className="p-4 rounded-2xl border border-indigo-300 bg-indigo-50/70 hover:bg-indigo-100/80 text-left transition cursor-pointer flex flex-col justify-between gap-2 group shadow-xs"
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-600/30 group-hover:scale-105 transition">
                        <Video className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-600 text-white">
                        Live
                      </span>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-zinc-900">Open Live Camera</div>
                      <p className="text-[11px] text-zinc-600 mt-0.5">
                        Snap multiple classroom photos in real time
                      </p>
                    </div>
                  </button>

                  {/* 2. Native Device Camera (Mobile Rear Camera App) */}
                  <div className="relative">
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      id="classroom-native-camera"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <label
                      htmlFor="classroom-native-camera"
                      className="h-full p-4 rounded-2xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 hover:border-indigo-400 text-left transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                      <div className="w-9 h-9 rounded-xl bg-white border border-zinc-200 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition shadow-xs">
                        <Camera className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-zinc-900">Phone Camera App</div>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          Capture via native camera (adds to list)
                        </p>
                      </div>
                    </label>
                  </div>

                  {/* 3. Upload Existing Photos from Gallery / Files */}
                  <div className="relative">
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      id="classroom-photos"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <label
                      htmlFor="classroom-photos"
                      className="h-full p-4 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 hover:bg-zinc-100 hover:border-indigo-400 text-left transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                      <div className="w-9 h-9 rounded-xl bg-white border border-zinc-200 text-zinc-700 flex items-center justify-center group-hover:scale-105 transition shadow-xs">
                        <Upload className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-zinc-900">Upload from Gallery</div>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          Select 1 or more saved classroom photos
                        </p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Selected File Badges / Previews */}
                {selectedFiles.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    {selectedFiles.map((file, idx) => {
                      const objectUrl = URL.createObjectURL(file);
                      return (
                        <div
                          key={idx}
                          className="group relative rounded-xl overflow-hidden border border-zinc-200 bg-white aspect-video flex flex-col justify-end"
                        >
                          <img
                            src={objectUrl}
                            alt={`Classroom Angle ${idx + 1}`}
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
                          <div className="relative p-2 flex items-center justify-between z-10">
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-black/60 text-indigo-700 border border-zinc-200">
                              Angle #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setPreviewUploadFile({ file, url: objectUrl, index: idx })}
                                className="p-1 rounded-md bg-black/60 hover:bg-black/90 text-zinc-700 hover:text-zinc-900 transition cursor-pointer"
                                title="Enlarge preview"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFile(idx)}
                                className="p-1 rounded-md bg-black/60 hover:bg-rose-600/80 text-zinc-700 hover:text-zinc-900 transition cursor-pointer"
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
              <div className="pt-3 border-t border-zinc-200 flex items-center justify-end gap-2.5">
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
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-zinc-500 hover:text-zinc-900 transition cursor-pointer"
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
                <div className="p-3 rounded-xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-700 flex items-center gap-2.5 animate-pulse">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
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

      {/* Uploaded File Right Slider Preview */}
      {previewUploadFile && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
          onClick={() => setPreviewUploadFile(null)}
        >
          <div
            className="w-full max-w-xl h-full bg-white border-l border-zinc-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Angle #{previewUploadFile.index + 1}
                </span>
                <span className="text-sm font-semibold text-zinc-900 truncate max-w-xs">
                  {previewUploadFile.file.name}
                </span>
                <span className="text-xs text-zinc-500 font-mono">
                  ({(previewUploadFile.file.size / (1024 * 1024)).toFixed(2)} MB)
                </span>
              </div>
              <button
                onClick={() => setPreviewUploadFile(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 p-4 bg-zinc-50 flex items-center justify-center overflow-hidden">
              <img
                src={previewUploadFile.url}
                alt="Enlarged Classroom Preview"
                className="max-h-[55vh] w-auto object-contain rounded-xl shadow-lg border border-zinc-200"
              />
            </div>
          </div>
        </div>
      )}

      {/* Historical Session Photos Right Slide-over Drawer */}
      {viewingPhotosSession && viewingPhotosSession.photos && viewingPhotosSession.photos.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
          onClick={() => setViewingPhotosSession(null)}
        >
          <div
            className="w-full max-w-xl h-full bg-white border-l border-zinc-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="p-4 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-zinc-900">
                    Class Attendance Evidence Photos
                  </h3>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-zinc-200/80 text-zinc-700">
                    {viewingPhotosSession.session_date}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Multi-angle classroom inspection and facial detection overlays
                </p>
              </div>

              <div className="flex items-center gap-2">
                {/* Switcher: Annotated vs Raw */}
                <div className="flex rounded-lg bg-zinc-200/70 p-0.5 text-xs">
                  <button
                    onClick={() => setActivePhotoTab("annotated")}
                    className={`px-3 py-1 rounded-md font-semibold transition cursor-pointer ${
                      activePhotoTab === "annotated"
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    Face Detection Boxes
                  </button>
                  <button
                    onClick={() => setActivePhotoTab("raw")}
                    className={`px-3 py-1 rounded-md font-semibold transition cursor-pointer ${
                      activePhotoTab === "raw"
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    Original Raw Photo
                  </button>
                </div>

                <button
                  onClick={() => setViewingPhotosSession(null)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200 transition cursor-pointer"
                  title="Close Slider"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Sub-bar: Angle Selector and Info */}
            <div className="px-4 py-2 border-b border-zinc-200 bg-zinc-50/50 flex items-center justify-between flex-wrap gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-zinc-600 font-semibold mr-1">Camera Angles:</span>
                {viewingPhotosSession.photos.map((p, pIdx) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPhotoIdx(pIdx)}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer flex items-center gap-1 ${
                      selectedPhotoIdx === pIdx
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-white text-zinc-700 hover:bg-zinc-100 border border-zinc-200"
                    }`}
                  >
                    <span>Angle #{p.photo_order || pIdx + 1}</span>
                    <span className={`text-[10px] ${selectedPhotoIdx === pIdx ? "text-indigo-200" : "text-zinc-500"}`}>
                      ({p.faces_detected} faces)
                    </span>
                  </button>
                ))}
              </div>

              {viewingPhotosSession.photos[selectedPhotoIdx] && (
                <div className="flex items-center gap-3 text-zinc-700">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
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
                        className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 underline font-semibold"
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
            <div className="flex-1 p-3 bg-zinc-50 flex items-center justify-center overflow-auto">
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
                  <div className="relative max-w-full flex items-center justify-center">
                    <img
                      src={fullUrl}
                      alt={`Class Session Angle ${selectedPhotoIdx + 1}`}
                      className="max-h-[55vh] w-auto object-contain rounded-xl shadow-md border border-zinc-200"
                    />
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Real-Time Multi-Shot Live Camera Slider */}
      {isCameraOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
          onClick={closeLiveCamera}
        >
          <div
            className="w-full max-w-xl h-full bg-white border-l border-zinc-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Camera Header */}
            <div className="p-4 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                  <Video className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">Real-Time Classroom Camera</h3>
                  <p className="text-[11px] text-zinc-500">
                    Capture multiple angles continuously before uploading
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={switchCameraFacing}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-200 text-xs font-semibold transition cursor-pointer"
                  title="Switch Front / Back Camera"
                >
                  <SwitchCamera className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Flip</span>
                </button>
                <button
                  type="button"
                  onClick={closeLiveCamera}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200 transition cursor-pointer"
                  title="Close Camera"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Live Video Feed */}
            <div className="flex-1 bg-zinc-950 relative flex items-center justify-center overflow-hidden">
              {cameraError ? (
                <div className="p-6 text-center max-w-sm space-y-3">
                  <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
                  <p className="text-xs text-zinc-200 leading-relaxed">{cameraError}</p>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-contain"
                  />
                  {shutterFlash && (
                    <div className="absolute inset-0 bg-white/70 pointer-events-none transition-opacity" />
                  )}
                </>
              )}
            </div>

            {/* Captured Shots Strip */}
            {capturedShots.length > 0 && (
              <div className="p-3 bg-zinc-50 border-t border-zinc-200 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-700">
                    Captured Shots ({capturedShots.length})
                  </span>
                  <span className="text-[11px] text-zinc-500">Tap shutter again for more angles</span>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {capturedShots.map((shot, idx) => (
                    <div
                      key={idx}
                      className="relative flex-shrink-0 w-20 h-14 rounded-lg overflow-hidden border border-zinc-300 bg-white group"
                    >
                      <img
                        src={shot.url}
                        alt={`Shot ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeCapturedShot(idx)}
                        className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/70 text-white hover:bg-rose-600 transition cursor-pointer"
                        title="Remove shot"
                      >
                        <X className="w-3 h-3" />
                      </button>
                      <span className="absolute bottom-0.5 left-0.5 text-[9px] font-mono font-bold px-1 rounded bg-black/70 text-white">
                        #{idx + 1}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Camera Controls Footer */}
            <div className="p-4 border-t border-zinc-200 bg-white flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={closeLiveCamera}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-zinc-100 transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={captureLiveShot}
                disabled={!!cameraError}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/30 transition cursor-pointer disabled:opacity-40"
              >
                <Aperture className="w-4 h-4" />
                <span>Capture Photo</span>
              </button>

              <button
                type="button"
                onClick={commitCapturedShots}
                disabled={capturedShots.length === 0}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-40"
              >
                <Check className="w-4 h-4" />
                <span>Use ({capturedShots.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
