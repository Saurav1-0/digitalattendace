"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Building2,
  Layers,
  BookOpen,
  UserCheck,
  Users,
  Plus,
  Edit2,
  Trash2,
  Search,
  CheckCircle,
  AlertCircle,
  Shield,
  Camera,
  X,
  Loader2,
  RefreshCw,
  Eye,
  UploadCloud,
} from "lucide-react";
import {
  fetchDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  fetchClassSections,
  createClassSection,
  updateClassSection,
  deleteClassSection,
  fetchSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  fetchFacultyList,
  createFacultyMember,
  updateFacultyMember,
  deleteFacultyMember,
  createFacultyAllocation,
  fetchAllAllocations,
  deleteAllocation,
  fetchAllStudents,
  registerNewStudent,
  updateStudent,
  deleteStudent,
  addStudentFacePortrait,
  fetchStudentFaces,
  deleteStudentFace,
  replaceStudentFace,
  getMediaUrl,
  fetchColleges,
  College,
  Department,
  ClassSection,
  Subject,
  FacultyUser,
  FacultyAllocation,
  StudentInRoster,
} from "../lib/api";
import { compressImageForUpload } from "../lib/imageUtils";
import { formatDateIST } from "../lib/dateUtils";

type HodTab = "departments" | "classes" | "subjects" | "faculty" | "students";

type EditModalState =
  | { type: "dept"; data: Department }
  | { type: "class"; data: ClassSection }
  | { type: "subject"; data: Subject }
  | { type: "faculty"; data: FacultyUser }
  | { type: "student"; data: StudentInRoster }
  | { type: null; data: null };

export default function HodView() {
  const [activeTab, setActiveTab] = useState<HodTab>("departments");
  const [colleges, setColleges] = useState<College[]>([]);
  const [collegeId, setCollegeId] = useState<string>("");

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const urlTab = params.get("tab") as HodTab | null;
      if (urlTab && ["departments", "classes", "subjects", "faculty", "students"].includes(urlTab)) {
        setActiveTab(urlTab);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleTabChange = (tab: HodTab) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState(null, "", url.toString());
    }
  };

  // Global Data States
  const [departments, setDepartments] = useState<Department[]>([]);
  const [classSections, setClassSections] = useState<ClassSection[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [facultyMembers, setFacultyMembers] = useState<FacultyUser[]>([]);
  const [allocations, setAllocations] = useState<FacultyAllocation[]>([]);
  const [students, setStudents] = useState<StudentInRoster[]>([]);

  // Search & Filter States
  const [deptSearch, setDeptSearch] = useState("");
  const [classSearch, setClassSearch] = useState("");
  const [subjectSearch, setSubjectSearch] = useState("");
  const [facultySearch, setFacultySearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [studentSectionFilter, setStudentSectionFilter] = useState<string>("all");

  // Notifications
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  // Modals & Edit States
  const [editModal, setEditModal] = useState<EditModalState>({ type: null, data: null });

  // Student Faces Modal
  const [viewFacesStudent, setViewFacesStudent] = useState<StudentInRoster | null>(null);
  const [studentFaceList, setStudentFaceList] = useState<{ id: string; photo_path: string; created_at: string }[]>([]);
  const [faceUploadFile, setFaceUploadFile] = useState<File | null>(null);
  const faceUploadPreviewUrl = useMemo(() => {
    if (!faceUploadFile) return null;
    return URL.createObjectURL(faceUploadFile);
  }, [faceUploadFile]);
  const [uploadingFace, setUploadingFace] = useState(false);
  const [replacingFaceId, setReplacingFaceId] = useState<string | null>(null);
  const [previewImageModal, setPreviewImageModal] = useState<{ url: string; title: string; subtitle?: string; id?: string } | null>(null);

  // --- Department Form States ---
  const [newDeptCode, setNewDeptCode] = useState("");
  const [newDeptName, setNewDeptName] = useState("");

  // --- Class Section Form States ---
  const [newClassDeptId, setNewClassDeptId] = useState<number>(1);
  const [newClassSem, setNewClassSem] = useState<number>(4);
  const [newClassSectionName, setNewClassSectionName] = useState("A");
  const [newClassAcademicYear, setNewClassAcademicYear] = useState("2026-2027");

  // --- Subject Form States ---
  const [newSubCode, setNewSubCode] = useState("");
  const [newSubName, setNewSubName] = useState("");
  const [newSubDeptId, setNewSubDeptId] = useState<number>(1);
  const [newSubScheme, setNewSubScheme] = useState("2026_NEP");
  const [newSubCredits, setNewSubCredits] = useState<number>(4);

  // --- Faculty Form States ---
  const [newFacName, setNewFacName] = useState("");
  const [newFacEmail, setNewFacEmail] = useState("");
  const [newFacRole, setNewFacRole] = useState("FACULTY");
  const [newFacDeptId, setNewFacDeptId] = useState<number>(1);

  // --- Allocation Form States ---
  const [allocFacId, setAllocFacId] = useState("");
  const [allocSubId, setAllocSubId] = useState<number | "">("");
  const [allocSecId, setAllocSecId] = useState("");

  // --- Student Form States ---
  const [newStdRoll, setNewStdRoll] = useState("");
  const [newStdReg, setNewStdReg] = useState("");
  const [newStdName, setNewStdName] = useState("");
  const [newStdSectionId, setNewStdSectionId] = useState("");

  // Auto-dismiss alerts
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess(null);
        setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [success, error]);

  // Initial Data Load
  const reloadAll = async () => {
    setLoading(true);
    const targetCid = collegeId || undefined;
    try {
      const [depts, secs, subs, facs, allocs, stds] = await Promise.all([
        fetchDepartments(targetCid).catch(() => []),
        fetchClassSections(targetCid).catch(() => []),
        fetchSubjects(targetCid).catch(() => []),
        fetchFacultyList(targetCid).catch(() => []),
        fetchAllAllocations(targetCid).catch(() => []),
        fetchAllStudents(targetCid).catch(() => []),
      ]);

      setDepartments(depts);
      if (depts.length > 0) {
        setNewClassDeptId(depts[0].id);
        setNewSubDeptId(depts[0].id);
        setNewFacDeptId(depts[0].id);
      }

      setClassSections(secs);
      if (secs.length > 0) {
        setAllocSecId(secs[0].id);
        setNewStdSectionId(secs[0].id);
      }

      setSubjects(subs);
      if (subs.length > 0) {
        setAllocSubId(subs[0].id);
      }

      setFacultyMembers(facs);
      if (facs.length > 0) {
        setAllocFacId(facs[0].id);
      }

      setAllocations(allocs);
      setStudents(stds);
    } catch (err: unknown) {
      console.warn("Error refreshing HOD data:", err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function initData() {
      setLoading(true);
      try {
        const cols = await fetchColleges().catch(() => []);
        if (!isMounted) return;
        setColleges(cols);
        const activeCid = cols.length > 0 ? (cols[0].code || cols[0].id) : "";
        setCollegeId(activeCid);

        const [depts, secs, subs, facs, allocs, stds] = await Promise.all([
          fetchDepartments(activeCid || undefined).catch(() => []),
          fetchClassSections(activeCid || undefined).catch(() => []),
          fetchSubjects(activeCid || undefined).catch(() => []),
          fetchFacultyList(activeCid || undefined).catch(() => []),
          fetchAllAllocations(activeCid || undefined).catch(() => []),
          fetchAllStudents(activeCid || undefined).catch(() => []),
        ]);

        if (!isMounted) return;

        setDepartments(depts);
        if (depts.length > 0) {
          setNewClassDeptId(depts[0].id);
          setNewSubDeptId(depts[0].id);
          setNewFacDeptId(depts[0].id);
        }

        setClassSections(secs);
        if (secs.length > 0) {
          setAllocSecId(secs[0].id);
          setNewStdSectionId(secs[0].id);
        }

        setSubjects(subs);
        if (subs.length > 0) {
          setAllocSubId(subs[0].id);
        }

        setFacultyMembers(facs);
        if (facs.length > 0) {
          setAllocFacId(facs[0].id);
        }

        setAllocations(allocs);
        setStudents(stds);
      } catch (err: unknown) {
        console.warn("Error loading HOD data:", err instanceof Error ? err.message : String(err));
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    initData();
    return () => {
      isMounted = false;
    };
  }, [collegeId]);

  // ==================== 1. DEPARTMENT CRUD ====================
  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptCode.trim() || !newDeptName.trim()) {
      setError("Department Code and Name are required.");
      return;
    }
    try {
      await createDepartment({
        college_id: collegeId,
        code: newDeptCode.trim().toUpperCase(),
        name: newDeptName.trim(),
      });
      setSuccess(`Department ${newDeptCode.toUpperCase()} created successfully!`);
      setNewDeptCode("");
      setNewDeptName("");
      const updated = await fetchDepartments(collegeId);
      setDepartments(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create department.");
    }
  };

  const handleUpdateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editModal.type !== "dept") return;
    try {
      await updateDepartment(editModal.data.id, {
        code: editModal.data.code.trim().toUpperCase(),
        name: editModal.data.name.trim(),
      });
      setSuccess("Department updated successfully!");
      setEditModal({ type: null, data: null });
      const updated = await fetchDepartments(collegeId);
      setDepartments(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update department.");
    }
  };

  const handleDeleteDept = async (id: number, name: string) => {
    if (!window.confirm(`Are you sure you want to delete department "${name}"?`)) return;
    try {
      await deleteDepartment(id);
      setSuccess(`Department "${name}" deleted successfully.`);
      const updated = await fetchDepartments(collegeId);
      setDepartments(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete department.");
    }
  };

  // ==================== 2. CLASS SECTION CRUD ====================
  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createClassSection({
        college_id: collegeId,
        department_id: Number(newClassDeptId),
        semester: Number(newClassSem),
        section_name: newClassSectionName.trim().toUpperCase(),
        academic_year: newClassAcademicYear.trim(),
      });
      setSuccess(`Class Section Sem ${newClassSem}-${newClassSectionName} created successfully!`);
      const updated = await fetchClassSections(collegeId);
      setClassSections(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create class section.");
    }
  };

  const handleUpdateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editModal.type !== "class") return;
    try {
      await updateClassSection(editModal.data.id, {
        department_id: Number(editModal.data.department_id),
        semester: Number(editModal.data.semester),
        section_name: editModal.data.section_name.trim().toUpperCase(),
        academic_year: editModal.data.academic_year.trim(),
        is_active: editModal.data.is_active,
      });
      setSuccess("Class Section updated successfully!");
      setEditModal({ type: null, data: null });
      const updated = await fetchClassSections(collegeId);
      setClassSections(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update class section.");
    }
  };

  const handleDeleteClass = async (id: string, label: string) => {
    if (!window.confirm(`Are you sure you want to delete class section "${label}"?`)) return;
    try {
      await deleteClassSection(id);
      setSuccess(`Class section "${label}" deleted.`);
      const updated = await fetchClassSections(collegeId);
      setClassSections(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete class section.");
    }
  };

  // ==================== 3. SUBJECT CRUD ====================
  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubCode.trim() || !newSubName.trim()) {
      setError("Subject Code and Name are required.");
      return;
    }
    try {
      await createSubject({
        college_id: collegeId,
        department_id: Number(newSubDeptId),
        code: newSubCode.trim().toUpperCase(),
        name: newSubName.trim(),
        scheme_version: newSubScheme.trim(),
        credits: Number(newSubCredits),
      });
      setSuccess(`Subject "${newSubCode.toUpperCase()} - ${newSubName}" added!`);
      setNewSubCode("");
      setNewSubName("");
      const updated = await fetchSubjects(collegeId);
      setSubjects(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create subject.");
    }
  };

  const handleUpdateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editModal.type !== "subject") return;
    try {
      await updateSubject(editModal.data.id, {
        code: editModal.data.code.trim().toUpperCase(),
        name: editModal.data.name.trim(),
        department_id: Number(editModal.data.department_id),
        scheme_version: editModal.data.scheme_version.trim(),
        credits: Number(editModal.data.credits),
      });
      setSuccess("Subject updated successfully!");
      setEditModal({ type: null, data: null });
      const updated = await fetchSubjects(collegeId);
      setSubjects(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update subject.");
    }
  };

  const handleDeleteSubject = async (id: number, code: string) => {
    if (!window.confirm(`Are you sure you want to delete subject "${code}"?`)) return;
    try {
      await deleteSubject(id);
      setSuccess(`Subject "${code}" removed.`);
      const updated = await fetchSubjects(collegeId);
      setSubjects(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete subject.");
    }
  };

  // ==================== 4. FACULTY & ALLOCATION CRUD ====================
  const handleCreateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFacName.trim() || !newFacEmail.trim()) {
      setError("Faculty Full Name and Email are required.");
      return;
    }
    try {
      await createFacultyMember({
        college_id: collegeId,
        full_name: newFacName.trim(),
        email: newFacEmail.trim().toLowerCase(),
        role: newFacRole,
        department_id: Number(newFacDeptId),
      });
      setSuccess(`Faculty member "${newFacName}" added!`);
      setNewFacName("");
      setNewFacEmail("");
      const updated = await fetchFacultyList(collegeId);
      setFacultyMembers(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to register faculty.");
    }
  };

  const handleUpdateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editModal.type !== "faculty") return;
    try {
      await updateFacultyMember(editModal.data.id, {
        full_name: editModal.data.full_name.trim(),
        email: editModal.data.email.trim().toLowerCase(),
        role: editModal.data.role,
        department_id: editModal.data.department_id ? Number(editModal.data.department_id) : null,
      });
      setSuccess("Faculty details updated!");
      setEditModal({ type: null, data: null });
      const updated = await fetchFacultyList(collegeId);
      setFacultyMembers(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update faculty.");
    }
  };

  const handleDeleteFaculty = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to remove faculty member "${name}"?`)) return;
    try {
      await deleteFacultyMember(id);
      setSuccess(`Faculty member "${name}" removed.`);
      const updated = await fetchFacultyList(collegeId);
      setFacultyMembers(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to remove faculty member.");
    }
  };

  const handleAllocateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocFacId || !allocSubId || !allocSecId) {
      setError("Please select faculty, subject, and class section.");
      return;
    }
    try {
      await createFacultyAllocation({
        faculty_id: allocFacId,
        subject_id: Number(allocSubId),
        class_section_id: allocSecId,
      });
      setSuccess("Faculty successfully allocated to class subject!");
      const updated = await fetchAllAllocations();
      setAllocations(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to allocate faculty.");
    }
  };

  const handleDeleteAllocation = async (allocationId: string) => {
    if (!window.confirm("Remove this faculty allocation?")) return;
    try {
      await deleteAllocation(allocationId);
      setSuccess("Allocation unassigned successfully.");
      const updated = await fetchAllAllocations();
      setAllocations(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to remove allocation.");
    }
  };

  // ==================== 5. STUDENT & BIOMETRIC CRUD ====================
  const handleRegisterStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const roll = newStdRoll.trim();
    const reg = newStdReg.trim();
    if (!newStdName.trim()) {
      setError("Student full name is required.");
      return;
    }
    if (!roll && !reg) {
      setError("Please enter at least one identifier: Roll Number or Registration Number.");
      return;
    }
    try {
      await registerNewStudent({
        college_id: collegeId,
        roll_number: roll || null,
        registration_number: reg || null,
        full_name: newStdName.trim(),
        class_section_id: newStdSectionId || undefined,
      });
      setSuccess(`Student "${newStdName}" enrolled successfully!`);
      setNewStdRoll("");
      setNewStdReg("");
      setNewStdName("");
      const updated = await fetchAllStudents(collegeId);
      setStudents(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to enroll student.");
    }
  };

  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editModal.type !== "student") return;
    const roll = editModal.data.roll_number ? editModal.data.roll_number.trim() : "";
    const reg = editModal.data.registration_number ? editModal.data.registration_number.trim() : "";
    if (!editModal.data.full_name?.trim()) {
      setError("Student full name is required.");
      return;
    }
    if (!roll && !reg) {
      setError("Please enter at least one identifier: Roll Number or Registration Number.");
      return;
    }
    try {
      await updateStudent(editModal.data.student_id, {
        roll_number: roll || null,
        registration_number: reg || null,
        full_name: editModal.data.full_name.trim(),
        class_section_id: editModal.data.class_section_id || undefined,
        is_active: editModal.data.is_active,
      });
      setSuccess("Student details updated successfully!");
      setEditModal({ type: null, data: null });
      const updated = await fetchAllStudents(collegeId);
      setStudents(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update student.");
    }
  };

  const handleDeleteStudent = async (studentId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete student "${name}"? This removes attendance records.`)) return;
    try {
      await deleteStudent(studentId);
      setSuccess(`Student "${name}" deleted.`);
      const updated = await fetchAllStudents(collegeId);
      setStudents(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete student.");
    }
  };

  // Manage Reference Face Photos Modal
  const openFacesModal = async (st: StudentInRoster) => {
    setViewFacesStudent(st);
    setFaceUploadFile(null);
    try {
      const faces = await fetchStudentFaces(st.student_id);
      setStudentFaceList(faces);
    } catch {
      setStudentFaceList([]);
    }
  };

  const handleUploadFaceForStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewFacesStudent || !faceUploadFile) return;
    setUploadingFace(true);
    try {
      const optimizedFace = await compressImageForUpload(faceUploadFile, 1200, 0.88);
      await addStudentFacePortrait(viewFacesStudent.student_id, optimizedFace);
      setSuccess(`Reference portrait registered for ${viewFacesStudent.full_name}!`);
      setFaceUploadFile(null);
      const updatedFaces = await fetchStudentFaces(viewFacesStudent.student_id);
      setStudentFaceList(updatedFaces);
      const updatedStds = await fetchAllStudents(collegeId);
      setStudents(updatedStds);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to register face portrait. Make sure only 1 face is clearly visible.");
    } finally {
      setUploadingFace(false);
    }
  };

  const handleDeleteFace = async (embeddingId: string) => {
    if (!window.confirm("Remove this reference photo? It will be deleted from storage and biometrics.")) return;
    try {
      await deleteStudentFace(embeddingId);
      setSuccess("Reference portrait removed successfully.");
      if (viewFacesStudent) {
        const updatedFaces = await fetchStudentFaces(viewFacesStudent.student_id);
        setStudentFaceList(updatedFaces);
        const updatedStds = await fetchAllStudents(collegeId);
        setStudents(updatedStds);
      }
      if (previewImageModal && previewImageModal.id === embeddingId) {
        setPreviewImageModal(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to remove face portrait.");
    }
  };

  const handleReplaceFace = async (embeddingId: string, file: File) => {
    setReplacingFaceId(embeddingId);
    try {
      const optimizedFace = await compressImageForUpload(file, 1200, 0.88);
      await replaceStudentFace(embeddingId, optimizedFace);
      setSuccess("Reference portrait updated successfully!");
      if (viewFacesStudent) {
        const updatedFaces = await fetchStudentFaces(viewFacesStudent.student_id);
        setStudentFaceList(updatedFaces);
        const updatedStds = await fetchAllStudents(collegeId);
        setStudents(updatedStds);
      }
      if (previewImageModal && previewImageModal.id === embeddingId) {
        setPreviewImageModal(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to replace face portrait. Make sure only 1 face is clearly visible.");
    } finally {
      setReplacingFaceId(null);
    }
  };

  // Filtered Lists
  const filteredDepts = departments.filter(
    (d) =>
      d.code.toLowerCase().includes(deptSearch.toLowerCase()) ||
      d.name.toLowerCase().includes(deptSearch.toLowerCase())
  );

  const filteredClasses = classSections.filter((c) => {
    const label = `Sem ${c.semester} ${c.section_name} ${c.academic_year}`;
    return label.toLowerCase().includes(classSearch.toLowerCase());
  });

  const filteredSubjects = subjects.filter(
    (s) =>
      s.code.toLowerCase().includes(subjectSearch.toLowerCase()) ||
      s.name.toLowerCase().includes(subjectSearch.toLowerCase()) ||
      s.scheme_version.toLowerCase().includes(subjectSearch.toLowerCase())
  );

  const filteredFaculty = facultyMembers.filter(
    (f) =>
      f.full_name.toLowerCase().includes(facultySearch.toLowerCase()) ||
      f.email.toLowerCase().includes(facultySearch.toLowerCase())
  );

  const filteredStudents = students.filter((s) => {
    const q = studentSearch.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (s.full_name || "").toLowerCase().includes(q) ||
      (s.roll_number || "").toLowerCase().includes(q) ||
      (s.registration_number || "").toLowerCase().includes(q);
    const matchesSec =
      studentSectionFilter === "all" || s.class_section_id === studentSectionFilter;
    return matchesSearch && matchesSec;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-zinc-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 flex-shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-zinc-900 tracking-tight">Department Administration</h2>
            <p className="text-xs text-zinc-500">Curriculum, faculty allocations, and student rosters</p>
          </div>
        </div>

        {/* Top Header Actions */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          {colleges.length > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs font-semibold">
              <Building2 className="w-3.5 h-3.5" />
              <span>{colleges.find((c) => c.id === collegeId || c.code === collegeId)?.name || colleges[0].name}</span>
            </div>
          )}
          <button
            onClick={reloadAll}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-white/[0.08] text-zinc-700 hover:text-zinc-900 text-xs font-semibold border border-zinc-200 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        <button
          onClick={() => handleTabChange("departments")}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
            activeTab === "departments"
              ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
              : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100"
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Departments ({departments.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("classes")}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
            activeTab === "classes"
              ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
              : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100"
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Classes ({classSections.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("subjects")}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
            activeTab === "subjects"
              ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
              : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Subjects ({subjects.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("faculty")}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
            activeTab === "faculty"
              ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
              : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100"
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>Faculty ({facultyMembers.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("students")}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
            activeTab === "students"
              ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
              : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100"
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Students ({students.length})</span>
        </button>
      </div>

      {/* Global Alerts */}
      {success && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
            <span>{success}</span>
          </div>
          <button onClick={() => setSuccess(null)} className="text-zinc-500 hover:text-zinc-900 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-500/30 text-rose-700 text-xs flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-zinc-500 hover:text-zinc-900 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 1: DEPARTMENTS CRUD                                       */}
      {/* ============================================================== */}
      {activeTab === "departments" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create Department Form */}
          <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 border-b border-zinc-200 pb-3">
              <Plus className="w-4 h-4 text-emerald-700" />
              <span>Create New Department</span>
            </div>
            <form onSubmit={handleCreateDept} className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Department Code</label>
                <input
                  type="text"
                  placeholder="e.g. CSE, ECE, ME"
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Department Name</label>
                <input
                  type="text"
                  placeholder="e.g. Computer Science & Engineering"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                Add Department
              </button>
            </form>
          </div>

          {/* Departments Table */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-zinc-900">Department Branches ({filteredDepts.length})</h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search departments..."
                  value={deptSearch}
                  onChange={(e) => setDeptSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-900"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-100/60 uppercase text-zinc-500 text-[10px] border-b border-zinc-200">
                  <tr>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Department Name</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {filteredDepts.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-6 text-center text-zinc-500">
                        No departments found.
                      </td>
                    </tr>
                  ) : (
                    filteredDepts.map((d) => (
                      <tr key={d.id} className="hover:bg-zinc-100/30 transition">
                        <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">{d.code}</td>
                        <td className="py-2.5 px-3 font-medium text-zinc-900">{d.name}</td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setEditModal({ type: "dept", data: { ...d } })}
                              className="p-1 rounded-lg hover:bg-zinc-700 text-zinc-500 hover:text-zinc-900 transition cursor-pointer"
                              title="Edit Department"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteDept(d.id, d.name)}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-500 hover:text-rose-700 transition cursor-pointer"
                              title="Delete Department"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: CLASS SECTIONS CRUD                                    */}
      {/* ============================================================== */}
      {activeTab === "classes" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create Class Section Form */}
          <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 border-b border-zinc-200 pb-3">
              <Plus className="w-4 h-4 text-emerald-700" />
              <span>Create Class Section</span>
            </div>
            <form onSubmit={handleCreateClass} className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Department</label>
                <select
                  value={newClassDeptId}
                  onChange={(e) => setNewClassDeptId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} - {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Semester (1-8)</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={newClassSem}
                    onChange={(e) => setNewClassSem(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Section</label>
                  <input
                    type="text"
                    placeholder="e.g. A, B"
                    value={newClassSectionName}
                    onChange={(e) => setNewClassSectionName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">Academic Year</label>
                <input
                  type="text"
                  placeholder="e.g. 2026-2027"
                  value={newClassAcademicYear}
                  onChange={(e) => setNewClassAcademicYear(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                Create Class Section
              </button>
            </form>
          </div>

          {/* Class Sections Table */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-zinc-900">Class Sections ({filteredClasses.length})</h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search semester, section..."
                  value={classSearch}
                  onChange={(e) => setClassSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-900"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-100/60 uppercase text-zinc-500 text-[10px] border-b border-zinc-200">
                  <tr>
                    <th className="py-2.5 px-3">Semester &amp; Section</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Academic Year</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {filteredClasses.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-zinc-500">
                        No class sections found.
                      </td>
                    </tr>
                  ) : (
                    filteredClasses.map((c) => {
                      const dept = departments.find((d) => d.id === c.department_id);
                      return (
                        <tr key={c.id} className="hover:bg-zinc-100/30 transition">
                          <td className="py-2.5 px-3 font-semibold text-zinc-900">
                            Semester {c.semester} - Section {c.section_name}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-700 font-mono">
                            {dept ? dept.code : `Dept #${c.department_id}`}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-zinc-500">{c.academic_year}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                c.is_active
                                  ? "text-emerald-700 bg-emerald-50 border border-emerald-200"
                                  : "text-zinc-500 bg-zinc-100"
                              }`}
                            >
                              {c.is_active ? "Active" : "Archived"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setEditModal({ type: "class", data: { ...c } })}
                                className="p-1 rounded-lg hover:bg-zinc-700 text-zinc-500 hover:text-zinc-900 transition cursor-pointer"
                                title="Edit Class Section"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() =>
                                  handleDeleteClass(c.id, `Sem ${c.semester}-${c.section_name}`)
                                }
                                className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-500 hover:text-rose-700 transition cursor-pointer"
                                title="Delete Class Section"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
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

      {/* ============================================================== */}
      {/* TAB 3: SUBJECTS CRUD                                           */}
      {/* ============================================================== */}
      {activeTab === "subjects" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create Subject Form */}
          <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 border-b border-zinc-200 pb-3">
              <Plus className="w-4 h-4 text-emerald-700" />
              <span>Create Subject</span>
            </div>
            <form onSubmit={handleCreateSubject} className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Subject Code</label>
                <input
                  type="text"
                  placeholder="e.g. CS401, EE201"
                  value={newSubCode}
                  onChange={(e) => setNewSubCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">Subject Title</label>
                <input
                  type="text"
                  placeholder="e.g. Operating Systems"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">Department</label>
                <select
                  value={newSubDeptId}
                  onChange={(e) => setNewSubDeptId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} - {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Scheme Version</label>
                  <input
                    type="text"
                    value={newSubScheme}
                    onChange={(e) => setNewSubScheme(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Credits (1-6)</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={newSubCredits}
                    onChange={(e) => setNewSubCredits(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                Add Subject
              </button>
            </form>
          </div>

          {/* Subjects Table */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-zinc-900">Curriculum Subjects ({filteredSubjects.length})</h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search code or title..."
                  value={subjectSearch}
                  onChange={(e) => setSubjectSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-900"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-100/60 uppercase text-zinc-500 text-[10px] border-b border-zinc-200">
                  <tr>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Subject Title</th>
                    <th className="py-2.5 px-3">Scheme</th>
                    <th className="py-2.5 px-3">Credits</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {filteredSubjects.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-zinc-500">
                        No subjects found.
                      </td>
                    </tr>
                  ) : (
                    filteredSubjects.map((s) => (
                      <tr key={s.id} className="hover:bg-zinc-100/30 transition">
                        <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">{s.code}</td>
                        <td className="py-2.5 px-3 font-semibold text-zinc-900">{s.name}</td>
                        <td className="py-2.5 px-3 font-mono text-zinc-500">{s.scheme_version}</td>
                        <td className="py-2.5 px-3 text-zinc-700">{s.credits} Credits</td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setEditModal({ type: "subject", data: { ...s } })}
                              className="p-1 rounded-lg hover:bg-zinc-700 text-zinc-500 hover:text-zinc-900 transition cursor-pointer"
                              title="Edit Subject"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteSubject(s.id, s.code)}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-500 hover:text-rose-700 transition cursor-pointer"
                              title="Delete Subject"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: FACULTY & ALLOCATIONS CRUD                             */}
      {/* ============================================================== */}
      {activeTab === "faculty" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Form A: Register Faculty Member */}
            <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 border-b border-zinc-200 pb-3">
                <Plus className="w-4 h-4 text-emerald-700" />
                <span>Register Faculty Member</span>
              </div>
              <form onSubmit={handleCreateFaculty} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Full Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Dr. Ramesh Kumar"
                    value={newFacName}
                    onChange={(e) => setNewFacName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Institutional Email</label>
                  <input
                    type="email"
                    placeholder="e.g. ramesh.kumar@cur.edu"
                    value={newFacEmail}
                    onChange={(e) => setNewFacEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-zinc-500 mb-1">Department</label>
                    <select
                      value={newFacDeptId}
                      onChange={(e) => setNewFacDeptId(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-500 mb-1">Role</label>
                    <select
                      value={newFacRole}
                      onChange={(e) => setNewFacRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                    >
                      <option value="FACULTY">Faculty</option>
                      <option value="HOD">HOD</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer"
                >
                  Save Faculty Member
                </button>
              </form>
            </div>

            {/* Form B: Allocate Faculty to Class & Subject */}
            <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 border-b border-zinc-200 pb-3">
                <Plus className="w-4 h-4 text-emerald-700" />
                <span>Allocate Faculty to Course</span>
              </div>
              <form onSubmit={handleAllocateFaculty} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Select Faculty Member</label>
                  <select
                    value={allocFacId}
                    onChange={(e) => setAllocFacId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  >
                    {facultyMembers.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.full_name} ({f.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Select Subject</label>
                  <select
                    value={allocSubId}
                    onChange={(e) => setAllocSubId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name} ({s.scheme_version})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Select Target Class Section</label>
                  <select
                    value={allocSecId}
                    onChange={(e) => setAllocSecId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  >
                    {classSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        Sem {sec.semester} Section {sec.section_name} ({sec.academic_year})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
                >
                  Assign Allocation
                </button>
              </form>
            </div>
          </div>

          {/* Tables Grid: Faculty Members List & Allocations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Faculty Members Table */}
            <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-zinc-900">Faculty Members ({filteredFaculty.length})</h3>
                <div className="relative w-48">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Search name..."
                    value={facultySearch}
                    onChange={(e) => setFacultySearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-900"
                  />
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-zinc-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-100/60 uppercase text-zinc-500 text-[10px] border-b border-zinc-200">
                    <tr>
                      <th className="py-2.5 px-3">Name</th>
                      <th className="py-2.5 px-3">Email</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {filteredFaculty.map((f) => (
                      <tr key={f.id} className="hover:bg-zinc-100/30 transition">
                        <td className="py-2.5 px-3 font-semibold text-zinc-900">{f.full_name}</td>
                        <td className="py-2.5 px-3 font-mono text-zinc-500">{f.email}</td>
                        <td className="py-2.5 px-3">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                            {f.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setEditModal({ type: "faculty", data: { ...f } })}
                              className="p-1 rounded-lg hover:bg-zinc-700 text-zinc-500 hover:text-zinc-900 transition cursor-pointer"
                              title="Edit Faculty"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteFaculty(f.id, f.full_name)}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-500 hover:text-rose-700 transition cursor-pointer"
                              title="Delete Faculty"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Course Allocations Table */}
            <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
              <h3 className="text-base font-bold text-zinc-900">Active Allocations ({allocations.length})</h3>
              <div className="overflow-x-auto rounded-xl border border-zinc-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-100/60 uppercase text-zinc-500 text-[10px] border-b border-zinc-200">
                    <tr>
                      <th className="py-2.5 px-3">Faculty</th>
                      <th className="py-2.5 px-3">Course</th>
                      <th className="py-2.5 px-3">Class</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {allocations.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-zinc-500">
                          No active course allocations.
                        </td>
                      </tr>
                    ) : (
                      allocations.map((a) => (
                        <tr key={a.allocation_id} className="hover:bg-zinc-100/30 transition">
                          <td className="py-2.5 px-3 font-semibold text-zinc-900">{a.faculty_name}</td>
                          <td className="py-2.5 px-3 font-mono text-emerald-700">
                            {a.subject_code} - {a.subject_name}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-700">
                            Sem {a.semester} ({a.section_name})
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => handleDeleteAllocation(a.allocation_id)}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-500 hover:text-rose-700 transition cursor-pointer"
                              title="Remove Allocation"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 5: STUDENTS & BIOMETRICS CRUD                              */}
      {/* ============================================================== */}
      {activeTab === "students" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Enroll Student Form */}
          <div className="p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 border-b border-zinc-200 pb-3">
              <Plus className="w-4 h-4 text-emerald-700" />
              <span>Enroll New Student</span>
            </div>
            <form onSubmit={handleRegisterStudent} className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Target Class Section</label>
                <select
                  value={newStdSectionId}
                  onChange={(e) => setNewStdSectionId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                >
                  {classSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      Sem {s.semester} Section {s.section_name} ({s.academic_year})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  Roll Number <span className="text-[10px] text-zinc-500 font-normal">(or Reg No)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 23105129099"
                  value={newStdRoll}
                  onChange={(e) => setNewStdRoll(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  Registration / Admission ID <span className="text-[10px] text-zinc-500 font-normal">(or Roll No)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. REG-2026-099"
                  value={newStdReg}
                  onChange={(e) => setNewStdReg(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Priya Sharma"
                  value={newStdName}
                  onChange={(e) => setNewStdName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                />
              </div>

              <p className="text-[10px] text-zinc-500">
                * Note: At least one identifier (Roll No or Registration No) is mandatory.
              </p>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                Enroll Student
              </button>
            </form>
          </div>

          {/* Students Roster Table */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-zinc-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-zinc-900">Student Roster ({filteredStudents.length})</h3>
                <p className="text-xs text-zinc-500">Manage enrolled students and multi-angle reference facial templates.</p>
              </div>

              {/* Filters */}
              <div className="flex items-center gap-2">
                <select
                  value={studentSectionFilter}
                  onChange={(e) => setStudentSectionFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-900"
                >
                  <option value="all">All Class Sections</option>
                  {classSections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      Sem {sec.semester} {sec.section_name}
                    </option>
                  ))}
                </select>

                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Search Roll, Reg No, Name..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-900"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-100/60 uppercase text-zinc-500 text-[10px] border-b border-zinc-200">
                  <tr>
                    <th className="py-2.5 px-3">Roll / Reg No</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Section</th>
                    <th className="py-2.5 px-3">Biometric Templates</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-zinc-500">
                        No students match the criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((st) => (
                      <tr key={st.student_id} className="hover:bg-zinc-100/30 transition">
                        <td className="py-2.5 px-3 font-mono text-zinc-900">
                          <div className="font-bold">{st.roll_number || st.registration_number || "—"}</div>
                          {st.roll_number && st.registration_number && (
                            <div className="text-[10px] text-zinc-500 font-normal">Reg: {st.registration_number}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-zinc-800">
                          <div className="flex items-center gap-2.5">
                            {st.photo_url ? (
                              <button
                                type="button"
                                onClick={() => openFacesModal(st)}
                                className="relative group cursor-pointer flex-shrink-0"
                                title="Click to view & manage photos"
                              >
                                <img
                                  src={getMediaUrl(st.photo_url)}
                                  alt={st.full_name}
                                  className="w-8 h-8 rounded-full object-cover border border-zinc-200 group-hover:border-emerald-500 transition"
                                />
                                <span className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                                  <Eye className="w-3 h-3 text-zinc-900" />
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openFacesModal(st)}
                                className="w-8 h-8 rounded-full bg-zinc-100 border border-zinc-300 flex items-center justify-center text-zinc-500 text-xs font-bold hover:border-emerald-500 hover:text-emerald-700 transition cursor-pointer flex-shrink-0"
                                title="No photo enrolled. Click to upload."
                              >
                                {st.full_name.charAt(0).toUpperCase()}
                              </button>
                            )}
                            <div>
                              <div className="text-zinc-900 font-medium">{st.full_name}</div>
                              <div className="text-[10px] text-zinc-500 flex items-center gap-1.5">
                                {st.face_count > 0 ? (
                                  <span className="text-emerald-700 flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                    {st.face_count} photo{st.face_count > 1 ? "s" : ""}
                                  </span>
                                ) : (
                                  <span className="text-amber-700/80 flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                                    No photo
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-zinc-500">
                          {st.section_name || "Unassigned"}
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            onClick={() => openFacesModal(st)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-700 border border-zinc-300 text-xs text-emerald-700 font-mono transition cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>{st.face_count} photo(s)</span>
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setEditModal({ type: "student", data: { ...st } })}
                              className="p-1 rounded-lg hover:bg-zinc-700 text-zinc-500 hover:text-zinc-900 transition cursor-pointer"
                              title="Edit Student"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteStudent(st.student_id, st.full_name)}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-500 hover:text-rose-700 transition cursor-pointer"
                              title="Delete Student"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* UNIVERSAL EDIT MODAL                                           */}
      {/* ============================================================== */}
      {editModal.type && editModal.data && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
          onClick={() => setEditModal({ type: null, data: null })}
        >
          <div
            className="w-full max-w-lg h-full bg-white border-l border-zinc-200 shadow-2xl p-6 space-y-4 overflow-y-auto animate-in slide-in-from-right duration-300 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-bold text-zinc-900 capitalize">
                Edit {editModal.type === "class" ? "Class Section" : editModal.type}
              </h3>
              <button
                onClick={() => setEditModal({ type: null, data: null })}
                className="text-zinc-500 hover:text-zinc-900 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Edit Department */}
            {editModal.type === "dept" && (
              <form onSubmit={handleUpdateDept} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Code</label>
                  <input
                    type="text"
                    value={editModal.data.code}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, code: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Name</label>
                  <input
                    type="text"
                    value={editModal.data.name}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, name: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200">
                  <button
                    type="button"
                    onClick={() => setEditModal({ type: null, data: null })}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-500 hover:text-zinc-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            )}

            {/* Edit Class Section */}
            {editModal.type === "class" && (
              <form onSubmit={handleUpdateClass} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Department</label>
                  <select
                    value={editModal.data.department_id}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, department_id: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} - {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-zinc-500 mb-1">Semester</label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={editModal.data.semester}
                      onChange={(e) =>
                        setEditModal({
                          ...editModal,
                          data: { ...editModal.data, semester: Number(e.target.value) },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-500 mb-1">Section</label>
                    <input
                      type="text"
                      value={editModal.data.section_name}
                      onChange={(e) =>
                        setEditModal({
                          ...editModal,
                          data: { ...editModal.data, section_name: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono uppercase"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Academic Year</label>
                  <input
                    type="text"
                    value={editModal.data.academic_year}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, academic_year: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono"
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="edit-class-active"
                    checked={editModal.data.is_active}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, is_active: e.target.checked },
                      })
                    }
                    className="rounded bg-zinc-100 border-zinc-300 text-emerald-600 focus:ring-0"
                  />
                  <label htmlFor="edit-class-active" className="text-xs text-zinc-700">
                    Active Semester
                  </label>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200">
                  <button
                    type="button"
                    onClick={() => setEditModal({ type: null, data: null })}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-500 hover:text-zinc-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            )}

            {/* Edit Subject */}
            {editModal.type === "subject" && (
              <form onSubmit={handleUpdateSubject} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Subject Code</label>
                  <input
                    type="text"
                    value={editModal.data.code}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, code: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Subject Name</label>
                  <input
                    type="text"
                    value={editModal.data.name}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, name: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Department</label>
                  <select
                    value={editModal.data.department_id}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, department_id: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} - {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-zinc-500 mb-1">Scheme</label>
                    <input
                      type="text"
                      value={editModal.data.scheme_version}
                      onChange={(e) =>
                        setEditModal({
                          ...editModal,
                          data: { ...editModal.data, scheme_version: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-500 mb-1">Credits</label>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={editModal.data.credits}
                      onChange={(e) =>
                        setEditModal({
                          ...editModal,
                          data: { ...editModal.data, credits: Number(e.target.value) },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200">
                  <button
                    type="button"
                    onClick={() => setEditModal({ type: null, data: null })}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-500 hover:text-zinc-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            )}

            {/* Edit Faculty */}
            {editModal.type === "faculty" && (
              <form onSubmit={handleUpdateFaculty} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={editModal.data.full_name}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, full_name: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Email</label>
                  <input
                    type="email"
                    value={editModal.data.email}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, email: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Role</label>
                  <select
                    value={editModal.data.role}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, role: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  >
                    <option value="FACULTY">Faculty</option>
                    <option value="HOD">HOD</option>
                  </select>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200">
                  <button
                    type="button"
                    onClick={() => setEditModal({ type: null, data: null })}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-500 hover:text-zinc-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            )}

            {/* Edit Student */}
            {editModal.type === "student" && (
              <form onSubmit={handleUpdateStudent} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">
                    Roll Number <span className="text-[10px] text-zinc-500 font-normal">(or Reg No)</span>
                  </label>
                  <input
                    type="text"
                    value={editModal.data.roll_number || ""}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, roll_number: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">
                    Registration / Admission ID <span className="text-[10px] text-zinc-500 font-normal">(or Roll No)</span>
                  </label>
                  <input
                    type="text"
                    value={editModal.data.registration_number || ""}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, registration_number: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Student Name *</label>
                  <input
                    type="text"
                    value={editModal.data.full_name}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, full_name: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  />
                </div>
                <p className="text-[10px] text-zinc-500">
                  * Note: At least one identifier (Roll No or Registration No) must remain.
                </p>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Class Section</label>
                  <select
                    value={editModal.data.class_section_id || ""}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, class_section_id: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-300 text-zinc-900 text-xs"
                  >
                    <option value="">-- No Class Section --</option>
                    {classSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        Sem {sec.semester} {sec.section_name} ({sec.academic_year})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200">
                  <button
                    type="button"
                    onClick={() => setEditModal({ type: null, data: null })}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-500 hover:text-zinc-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* STUDENT REFERENCE FACE BIOMETRICS MODAL                        */}
      {/* ============================================================== */}
      {viewFacesStudent && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
          onClick={() => {
            setViewFacesStudent(null);
            setFaceUploadFile(null);
          }}
        >
          <div className="w-full max-w-2xl h-full bg-white border-l border-zinc-200 shadow-2xl p-6 space-y-5 overflow-y-auto animate-in slide-in-from-right duration-300 flex flex-col justify-between" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                    <span>Reference Portraits: {viewFacesStudent.full_name}</span>
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {viewFacesStudent.roll_number && <span>Roll: {viewFacesStudent.roll_number} &bull; </span>}
                    {viewFacesStudent.registration_number && <span>Reg: {viewFacesStudent.registration_number} &bull; </span>}
                    <span className="text-emerald-700 font-medium">{studentFaceList.length} enrolled photo{studentFaceList.length !== 1 ? "s" : ""}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setViewFacesStudent(null);
                  setFaceUploadFile(null);
                }}
                className="text-zinc-500 hover:text-zinc-900 p-1.5 rounded-lg hover:bg-zinc-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Upload New Reference Face Photo */}
            <form onSubmit={handleUploadFaceForStudent} className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-800">
                  Enroll New Face Photo (Single Person Portrait)
                </label>
                <span className="text-[10px] text-zinc-500">Supports front or angled portraits</span>
              </div>

              {faceUploadPreviewUrl ? (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 border border-zinc-300">
                  <img
                    src={faceUploadPreviewUrl}
                    alt="Upload preview"
                    className="w-14 h-14 rounded-xl object-cover border border-emerald-500/40"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-zinc-900 truncate">{faceUploadFile?.name}</p>
                    <p className="text-[10px] text-zinc-500">
                      {faceUploadFile ? (faceUploadFile.size / 1024).toFixed(1) : 0} KB &bull; Ready to enroll
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFaceUploadFile(null)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-700 text-zinc-700 text-xs font-medium cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="submit"
                      disabled={uploadingFace}
                      className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                    >
                      {uploadingFace ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                      <span>{uploadingFace ? "Processing Face..." : "Upload & Enroll"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setFaceUploadFile(e.target.files ? e.target.files[0] : null)}
                    className="w-full text-xs text-zinc-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-zinc-100 file:text-zinc-800 file:text-xs hover:file:bg-zinc-700 cursor-pointer"
                  />
                  <button
                    type="submit"
                    disabled={uploadingFace || !faceUploadFile}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                  >
                    {uploadingFace ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>Upload</span>
                  </button>
                </div>
              )}
            </form>

            {/* Stored Face Portraits List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700">
                  Enrolled Biometric Reference Photos ({studentFaceList.length})
                </span>
                <span className="text-[10px] text-zinc-500">
                  Click any photo to enlarge & preview
                </span>
              </div>

              {studentFaceList.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500 bg-zinc-50 rounded-xl border border-zinc-200">
                  <Camera className="w-8 h-8 text-zinc-700 mx-auto mb-2" />
                  <p className="font-medium text-zinc-500">No facial reference photos uploaded yet.</p>
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Upload a portrait photo above so this student can be recognized during attendance scans.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-80 overflow-y-auto pr-1">
                  {studentFaceList.map((f, i) => (
                    <div
                      key={f.id}
                      className="p-2.5 rounded-2xl bg-zinc-50 border border-zinc-200 hover:border-zinc-300 transition flex flex-col justify-between space-y-2 group"
                    >
                      {/* Image Thumbnail with Overlay */}
                      <div
                        onClick={() =>
                          setPreviewImageModal({
                            url: getMediaUrl(f.photo_path),
                            title: viewFacesStudent.full_name,
                            subtitle: `Template #${i + 1} • Enrolled on ${formatDateIST(f.created_at)}`,
                            id: f.id,
                          })
                        }
                        className="relative aspect-[4/3] rounded-xl overflow-hidden bg-black/50 border border-zinc-200 cursor-pointer group-hover:border-emerald-500/40 transition"
                      >
                        <img
                          src={getMediaUrl(f.photo_path)}
                          alt={`Template #${i + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-sm text-[10px] font-mono text-emerald-700 font-bold border border-zinc-200">
                          #{i + 1}
                        </span>
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition gap-2">
                          <span className="p-1.5 rounded-lg bg-white/20 backdrop-blur-sm text-zinc-900" title="Enlarge preview">
                            <Eye className="w-4 h-4" />
                          </span>
                        </div>
                      </div>

                      {/* Card Footer with Details & Actions */}
                      <div className="flex items-center justify-between pt-1 border-t border-zinc-200 text-[11px]">
                        <span className="text-zinc-500 text-[10px]">
                          {formatDateIST(f.created_at)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {/* Preview Button */}
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImageModal({
                                url: getMediaUrl(f.photo_path),
                                title: viewFacesStudent.full_name,
                                subtitle: `Template #${i + 1} • Enrolled on ${formatDateIST(f.created_at)}`,
                                id: f.id,
                              })
                            }
                            className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 transition cursor-pointer"
                            title="Preview photo"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* Change / Replace Photo Button */}
                          <label
                            className={`p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-500 hover:text-emerald-700 transition cursor-pointer relative ${
                              replacingFaceId === f.id ? "opacity-50 pointer-events-none" : ""
                            }`}
                            title="Change / Replace photo"
                          >
                            {replacingFaceId === f.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              disabled={replacingFaceId === f.id}
                              onChange={(e) => {
                                if (e.target.files && e.target.files[0]) {
                                  handleReplaceFace(f.id, e.target.files[0]);
                                }
                              }}
                              className="hidden"
                            />
                          </label>

                          {/* Delete Photo Button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteFace(f.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-zinc-500 hover:text-rose-700 transition cursor-pointer"
                            title="Remove photo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-zinc-200 text-right">
              <button
                type="button"
                onClick={() => {
                  setViewFacesStudent(null);
                  setFaceUploadFile(null);
                }}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-700 text-zinc-900 text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* HIGH-RES PHOTO LIGHTBOX PREVIEW MODAL                          */}
      {/* ============================================================== */}
      {previewImageModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setPreviewImageModal(null)}
        >
          <div
            className="bg-white border border-zinc-300 rounded-2xl max-w-xl w-full p-5 space-y-4 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-zinc-200">
              <div>
                <h4 className="text-sm font-bold text-zinc-900">{previewImageModal.title}</h4>
                {previewImageModal.subtitle && (
                  <p className="text-xs text-zinc-500">{previewImageModal.subtitle}</p>
                )}
              </div>
              <button
                onClick={() => setPreviewImageModal(null)}
                className="text-zinc-500 hover:text-zinc-900 p-1 rounded-lg hover:bg-zinc-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* High Res Image Display */}
            <div className="relative rounded-xl overflow-hidden bg-black/70 border border-zinc-200 flex items-center justify-center min-h-[260px] max-h-[65vh]">
              <img
                src={previewImageModal.url}
                alt={previewImageModal.title}
                className="max-h-[62vh] max-w-full object-contain"
              />
            </div>

            {/* Actions Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-zinc-200">
              <div className="flex items-center gap-2">
                {previewImageModal.id && (
                  <>
                    <label className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-700 text-zinc-800 hover:text-zinc-900 text-xs font-medium transition cursor-pointer flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Change Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0] && previewImageModal.id) {
                            handleReplaceFace(previewImageModal.id, e.target.files[0]);
                          }
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        if (previewImageModal.id) {
                          handleDeleteFace(previewImageModal.id);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-500/20 text-rose-300 text-xs font-medium transition cursor-pointer flex items-center gap-1.5 border border-rose-200"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPreviewImageModal(null)}
                className="px-4 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-700 text-zinc-900 text-xs font-semibold cursor-pointer"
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
