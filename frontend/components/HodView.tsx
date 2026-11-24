"use client";

import React, { useState, useEffect } from "react";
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
  Department,
  ClassSection,
  Subject,
  FacultyUser,
  FacultyAllocation,
  StudentInRoster,
} from "../lib/api";

type HodTab = "departments" | "classes" | "subjects" | "faculty" | "students";

type EditModalState =
  | { type: "dept"; data: Department }
  | { type: "class"; data: ClassSection }
  | { type: "subject"; data: Subject }
  | { type: "faculty"; data: FacultyUser }
  | { type: "student"; data: StudentInRoster }
  | { type: null; data: null };

export default function HodView() {
  const [activeTab, setActiveTab] = useState<HodTab>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlTab = params.get("tab") as HodTab | null;
      if (urlTab && ["departments", "classes", "subjects", "faculty", "students"].includes(urlTab)) {
        return urlTab;
      }
    }
    return "departments";
  });
  const collegeId = "CUR";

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
  const [uploadingFace, setUploadingFace] = useState(false);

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
    try {
      const [depts, secs, subs, facs, allocs, stds] = await Promise.all([
        fetchDepartments(collegeId).catch(() => []),
        fetchClassSections(collegeId).catch(() => []),
        fetchSubjects(collegeId).catch(() => []),
        fetchFacultyList(collegeId).catch(() => []),
        fetchAllAllocations().catch(() => []),
        fetchAllStudents(collegeId).catch(() => []),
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
        const [depts, secs, subs, facs, allocs, stds] = await Promise.all([
          fetchDepartments(collegeId).catch(() => []),
          fetchClassSections(collegeId).catch(() => []),
          fetchSubjects(collegeId).catch(() => []),
          fetchFacultyList(collegeId).catch(() => []),
          fetchAllAllocations().catch(() => []),
          fetchAllStudents(collegeId).catch(() => []),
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
      await addStudentFacePortrait(viewFacesStudent.student_id, faceUploadFile);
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
    if (!window.confirm("Remove this reference photo?")) return;
    try {
      await deleteStudentFace(embeddingId);
      setSuccess("Reference portrait removed.");
      if (viewFacesStudent) {
        const updatedFaces = await fetchStudentFaces(viewFacesStudent.student_id);
        setStudentFaceList(updatedFaces);
        const updatedStds = await fetchAllStudents(collegeId);
        setStudents(updatedStds);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to remove face portrait.");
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
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 flex-shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-white tracking-tight">HOD Administration Portal</h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                Full Management
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Complete administrative control over Departments, Classes, Subjects, Faculty, and Student Enrolments.
            </p>
          </div>
        </div>

        {/* Global Refresh Button */}
        <button
          onClick={reloadAll}
          disabled={loading}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold border border-zinc-700 transition cursor-pointer self-start md:self-auto disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-zinc-800 text-xs sm:text-sm">
        <button
          onClick={() => handleTabChange("departments")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
            activeTab === "departments"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-zinc-400 hover:text-white hover:bg-zinc-900"
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Departments ({departments.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("classes")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
            activeTab === "classes"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-zinc-400 hover:text-white hover:bg-zinc-900"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Class Sections ({classSections.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("subjects")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
            activeTab === "subjects"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-zinc-400 hover:text-white hover:bg-zinc-900"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Subjects ({subjects.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("faculty")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
            activeTab === "faculty"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-zinc-400 hover:text-white hover:bg-zinc-900"
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Faculty &amp; Allocations ({facultyMembers.length})</span>
        </button>

        <button
          onClick={() => handleTabChange("students")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
            activeTab === "students"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-zinc-400 hover:text-white hover:bg-zinc-900"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Students &amp; Face Biometrics ({students.length})</span>
        </button>
      </div>

      {/* Global Alerts */}
      {success && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
            <span>{success}</span>
          </div>
          <button onClick={() => setSuccess(null)} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-zinc-400 hover:text-white cursor-pointer">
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
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>Create New Department</span>
            </div>
            <form onSubmit={handleCreateDept} className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Department Code</label>
                <input
                  type="text"
                  placeholder="e.g. CSE, ECE, ME"
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Department Name</label>
                <input
                  type="text"
                  placeholder="e.g. Computer Science & Engineering"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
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
          <div className="lg:col-span-2 p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-white">Department Branches ({filteredDepts.length})</h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search departments..."
                  value={deptSearch}
                  onChange={(e) => setDeptSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-zinc-800 border border-zinc-700 text-xs text-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-800/60 uppercase text-zinc-400 text-[10px] border-b border-zinc-800">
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
                      <tr key={d.id} className="hover:bg-zinc-800/30 transition">
                        <td className="py-2.5 px-3 font-mono font-bold text-emerald-400">{d.code}</td>
                        <td className="py-2.5 px-3 font-medium text-white">{d.name}</td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setEditModal({ type: "dept", data: { ...d } })}
                              className="p-1 rounded-lg hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer"
                              title="Edit Department"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteDept(d.id, d.name)}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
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
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>Create Class Section</span>
            </div>
            <form onSubmit={handleCreateClass} className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Department</label>
                <select
                  value={newClassDeptId}
                  onChange={(e) => setNewClassDeptId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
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
                  <label className="block text-xs text-zinc-400 mb-1">Semester (1-8)</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={newClassSem}
                    onChange={(e) => setNewClassSem(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Section</label>
                  <input
                    type="text"
                    placeholder="e.g. A, B"
                    value={newClassSectionName}
                    onChange={(e) => setNewClassSectionName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Academic Year</label>
                <input
                  type="text"
                  placeholder="e.g. 2026-2027"
                  value={newClassAcademicYear}
                  onChange={(e) => setNewClassAcademicYear(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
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
          <div className="lg:col-span-2 p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-white">Class Sections ({filteredClasses.length})</h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search semester, section..."
                  value={classSearch}
                  onChange={(e) => setClassSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-zinc-800 border border-zinc-700 text-xs text-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-800/60 uppercase text-zinc-400 text-[10px] border-b border-zinc-800">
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
                        <tr key={c.id} className="hover:bg-zinc-800/30 transition">
                          <td className="py-2.5 px-3 font-semibold text-white">
                            Semester {c.semester} - Section {c.section_name}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-300 font-mono">
                            {dept ? dept.code : `Dept #${c.department_id}`}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-zinc-400">{c.academic_year}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                c.is_active
                                  ? "text-emerald-400 bg-emerald-500/10 border border-emerald-500/20"
                                  : "text-zinc-500 bg-zinc-800"
                              }`}
                            >
                              {c.is_active ? "Active" : "Archived"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setEditModal({ type: "class", data: { ...c } })}
                                className="p-1 rounded-lg hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer"
                                title="Edit Class Section"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() =>
                                  handleDeleteClass(c.id, `Sem ${c.semester}-${c.section_name}`)
                                }
                                className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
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
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>Create Subject</span>
            </div>
            <form onSubmit={handleCreateSubject} className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Subject Code</label>
                <input
                  type="text"
                  placeholder="e.g. CS401, EE201"
                  value={newSubCode}
                  onChange={(e) => setNewSubCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Subject Title</label>
                <input
                  type="text"
                  placeholder="e.g. Operating Systems"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Department</label>
                <select
                  value={newSubDeptId}
                  onChange={(e) => setNewSubDeptId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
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
                  <label className="block text-xs text-zinc-400 mb-1">Scheme Version</label>
                  <input
                    type="text"
                    value={newSubScheme}
                    onChange={(e) => setNewSubScheme(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Credits (1-6)</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={newSubCredits}
                    onChange={(e) => setNewSubCredits(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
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
          <div className="lg:col-span-2 p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-white">Curriculum Subjects ({filteredSubjects.length})</h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search code or title..."
                  value={subjectSearch}
                  onChange={(e) => setSubjectSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-zinc-800 border border-zinc-700 text-xs text-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-800/60 uppercase text-zinc-400 text-[10px] border-b border-zinc-800">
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
                      <tr key={s.id} className="hover:bg-zinc-800/30 transition">
                        <td className="py-2.5 px-3 font-mono font-bold text-emerald-400">{s.code}</td>
                        <td className="py-2.5 px-3 font-semibold text-white">{s.name}</td>
                        <td className="py-2.5 px-3 font-mono text-zinc-400">{s.scheme_version}</td>
                        <td className="py-2.5 px-3 text-zinc-300">{s.credits} Credits</td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setEditModal({ type: "subject", data: { ...s } })}
                              className="p-1 rounded-lg hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer"
                              title="Edit Subject"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteSubject(s.id, s.code)}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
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
            <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>Register Faculty Member</span>
              </div>
              <form onSubmit={handleCreateFaculty} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Full Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Dr. Ramesh Kumar"
                    value={newFacName}
                    onChange={(e) => setNewFacName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Institutional Email</label>
                  <input
                    type="email"
                    placeholder="e.g. ramesh.kumar@cur.edu"
                    value={newFacEmail}
                    onChange={(e) => setNewFacEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Department</label>
                    <select
                      value={newFacDeptId}
                      onChange={(e) => setNewFacDeptId(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Role</label>
                    <select
                      value={newFacRole}
                      onChange={(e) => setNewFacRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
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
            <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>Allocate Faculty to Course</span>
              </div>
              <form onSubmit={handleAllocateFaculty} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Select Faculty Member</label>
                  <select
                    value={allocFacId}
                    onChange={(e) => setAllocFacId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  >
                    {facultyMembers.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.full_name} ({f.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Select Subject</label>
                  <select
                    value={allocSubId}
                    onChange={(e) => setAllocSubId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name} ({s.scheme_version})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Select Target Class Section</label>
                  <select
                    value={allocSecId}
                    onChange={(e) => setAllocSecId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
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
            <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Faculty Members ({filteredFaculty.length})</h3>
                <div className="relative w-48">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Search name..."
                    value={facultySearch}
                    onChange={(e) => setFacultySearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1 rounded-xl bg-zinc-800 border border-zinc-700 text-xs text-white"
                  />
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-800/60 uppercase text-zinc-400 text-[10px] border-b border-zinc-800">
                    <tr>
                      <th className="py-2.5 px-3">Name</th>
                      <th className="py-2.5 px-3">Email</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {filteredFaculty.map((f) => (
                      <tr key={f.id} className="hover:bg-zinc-800/30 transition">
                        <td className="py-2.5 px-3 font-semibold text-white">{f.full_name}</td>
                        <td className="py-2.5 px-3 font-mono text-zinc-400">{f.email}</td>
                        <td className="py-2.5 px-3">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400">
                            {f.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setEditModal({ type: "faculty", data: { ...f } })}
                              className="p-1 rounded-lg hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer"
                              title="Edit Faculty"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteFaculty(f.id, f.full_name)}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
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
            <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <h3 className="text-base font-bold text-white">Active Allocations ({allocations.length})</h3>
              <div className="overflow-x-auto rounded-xl border border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-800/60 uppercase text-zinc-400 text-[10px] border-b border-zinc-800">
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
                        <tr key={a.allocation_id} className="hover:bg-zinc-800/30 transition">
                          <td className="py-2.5 px-3 font-semibold text-white">{a.faculty_name}</td>
                          <td className="py-2.5 px-3 font-mono text-emerald-400">
                            {a.subject_code} - {a.subject_name}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-300">
                            Sem {a.semester} ({a.section_name})
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => handleDeleteAllocation(a.allocation_id)}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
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
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>Enroll New Student</span>
            </div>
            <form onSubmit={handleRegisterStudent} className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Target Class Section</label>
                <select
                  value={newStdSectionId}
                  onChange={(e) => setNewStdSectionId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                >
                  {classSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      Sem {s.semester} Section {s.section_name} ({s.academic_year})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Roll Number <span className="text-[10px] text-zinc-500 font-normal">(or Reg No)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 23105129099"
                  value={newStdRoll}
                  onChange={(e) => setNewStdRoll(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Registration / Admission ID <span className="text-[10px] text-zinc-500 font-normal">(or Roll No)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. REG-2026-099"
                  value={newStdReg}
                  onChange={(e) => setNewStdReg(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Priya Sharma"
                  value={newStdName}
                  onChange={(e) => setNewStdName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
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
          <div className="lg:col-span-2 p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">Student Roster ({filteredStudents.length})</h3>
                <p className="text-xs text-zinc-400">Manage enrolled students and multi-angle reference facial templates.</p>
              </div>

              {/* Filters */}
              <div className="flex items-center gap-2">
                <select
                  value={studentSectionFilter}
                  onChange={(e) => setStudentSectionFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 border border-zinc-700 text-xs text-white"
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
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-800 border border-zinc-700 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-800/60 uppercase text-zinc-400 text-[10px] border-b border-zinc-800">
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
                      <tr key={st.student_id} className="hover:bg-zinc-800/30 transition">
                        <td className="py-2.5 px-3 font-mono text-white">
                          <div className="font-bold">{st.roll_number || st.registration_number || "—"}</div>
                          {st.roll_number && st.registration_number && (
                            <div className="text-[10px] text-zinc-400 font-normal">Reg: {st.registration_number}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-zinc-200">{st.full_name}</td>
                        <td className="py-2.5 px-3 text-zinc-400">
                          {st.section_name || "Unassigned"}
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            onClick={() => openFacesModal(st)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs text-emerald-400 font-mono transition cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>{st.face_count} photo(s)</span>
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setEditModal({ type: "student", data: { ...st } })}
                              className="p-1 rounded-lg hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer"
                              title="Edit Student"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteStudent(st.student_id, st.full_name)}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white capitalize">
                Edit {editModal.type === "class" ? "Class Section" : editModal.type}
              </h3>
              <button
                onClick={() => setEditModal({ type: null, data: null })}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Edit Department */}
            {editModal.type === "dept" && (
              <form onSubmit={handleUpdateDept} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Code</label>
                  <input
                    type="text"
                    value={editModal.data.code}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, code: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Name</label>
                  <input
                    type="text"
                    value={editModal.data.name}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, name: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setEditModal({ type: null, data: null })}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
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
                  <label className="block text-xs text-zinc-400 mb-1">Department</label>
                  <select
                    value={editModal.data.department_id}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, department_id: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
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
                    <label className="block text-xs text-zinc-400 mb-1">Semester</label>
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
                      className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Section</label>
                    <input
                      type="text"
                      value={editModal.data.section_name}
                      onChange={(e) =>
                        setEditModal({
                          ...editModal,
                          data: { ...editModal.data, section_name: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono uppercase"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Academic Year</label>
                  <input
                    type="text"
                    value={editModal.data.academic_year}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, academic_year: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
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
                    className="rounded bg-zinc-800 border-zinc-700 text-emerald-600 focus:ring-0"
                  />
                  <label htmlFor="edit-class-active" className="text-xs text-zinc-300">
                    Active Semester
                  </label>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setEditModal({ type: null, data: null })}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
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
                  <label className="block text-xs text-zinc-400 mb-1">Subject Code</label>
                  <input
                    type="text"
                    value={editModal.data.code}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, code: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Subject Name</label>
                  <input
                    type="text"
                    value={editModal.data.name}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, name: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Department</label>
                  <select
                    value={editModal.data.department_id}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, department_id: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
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
                    <label className="block text-xs text-zinc-400 mb-1">Scheme</label>
                    <input
                      type="text"
                      value={editModal.data.scheme_version}
                      onChange={(e) =>
                        setEditModal({
                          ...editModal,
                          data: { ...editModal.data, scheme_version: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Credits</label>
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
                      className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setEditModal({ type: null, data: null })}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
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
                  <label className="block text-xs text-zinc-400 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={editModal.data.full_name}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, full_name: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Email</label>
                  <input
                    type="email"
                    value={editModal.data.email}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, email: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Role</label>
                  <select
                    value={editModal.data.role}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, role: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  >
                    <option value="FACULTY">Faculty</option>
                    <option value="HOD">HOD</option>
                  </select>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setEditModal({ type: null, data: null })}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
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
                  <label className="block text-xs text-zinc-400 mb-1">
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
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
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
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Student Name *</label>
                  <input
                    type="text"
                    value={editModal.data.full_name}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, full_name: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  />
                </div>
                <p className="text-[10px] text-zinc-500">
                  * Note: At least one identifier (Roll No or Registration No) must remain.
                </p>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Class Section</label>
                  <select
                    value={editModal.data.class_section_id || ""}
                    onChange={(e) =>
                      setEditModal({
                        ...editModal,
                        data: { ...editModal.data, class_section_id: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  >
                    <option value="">-- No Class Section --</option>
                    {classSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        Sem {sec.semester} {sec.section_name} ({sec.academic_year})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setEditModal({ type: null, data: null })}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>Reference Portraits: {viewFacesStudent.full_name}</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Roll: {viewFacesStudent.roll_number} &bull; Reg: {viewFacesStudent.registration_number}
                </p>
              </div>
              <button
                onClick={() => setViewFacesStudent(null)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Upload New Reference Face Photo */}
            <form onSubmit={handleUploadFaceForStudent} className="p-4 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-3">
              <label className="block text-xs font-semibold text-zinc-200">
                Upload Additional Angle Photo (1 person portrait)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFaceUploadFile(e.target.files ? e.target.files[0] : null)}
                  className="w-full text-xs text-zinc-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-zinc-800 file:text-zinc-200 file:text-xs hover:file:bg-zinc-700 cursor-pointer"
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
            </form>

            {/* Stored Face Portraits List */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-zinc-300">
                Registered Facial Templates ({studentFaceList.length})
              </span>
              {studentFaceList.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500 bg-zinc-950/40 rounded-xl border border-zinc-800/80">
                  No facial reference photos uploaded yet for this student.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto">
                  {studentFaceList.map((f, i) => (
                    <div
                      key={f.id}
                      className="p-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 font-bold flex items-center justify-center text-[10px]">
                          #{i + 1}
                        </span>
                        <div>
                          <span className="block font-medium text-white text-[11px]">Template Verified</span>
                          <span className="text-[10px] text-zinc-500">
                            {new Date(f.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => handleDeleteFace(f.id)}
                        className="text-zinc-400 hover:text-rose-400 p-1 rounded cursor-pointer"
                        title="Delete template"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-zinc-800 text-right">
              <button
                type="button"
                onClick={() => setViewFacesStudent(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
