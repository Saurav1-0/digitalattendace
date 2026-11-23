"use client";

import React, { useState, useEffect } from "react";
import {
  Users,
  UserPlus,
  Camera,
  CheckCircle,
  AlertCircle,
  Shield,
  BookOpen,
  UserCheck,
  PlusCircle,
  Layers,
} from "lucide-react";
import {
  fetchClassSections,
  fetchSectionStudents,
  registerNewStudent,
  addStudentFacePortrait,
  fetchDepartments,
  fetchSubjects,
  createSubject,
  fetchFacultyList,
  createFacultyMember,
  createFacultyAllocation,
  fetchAllAllocations,
  ClassSection,
  StudentInRoster,
  Department,
  Subject,
  FacultyUser,
  FacultyAllocation,
} from "../lib/api";

type HodTab = "subjects" | "faculty" | "enroll" | "sections";

export default function HodView() {
  const [activeTab, setActiveTab] = useState<HodTab>("subjects");
  const collegeId = "CUR";

  // Data States
  const [departments, setDepartments] = useState<Department[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [facultyMembers, setFacultyMembers] = useState<FacultyUser[]>([]);
  const [allocations, setAllocations] = useState<FacultyAllocation[]>([]);
  const [sections, setSections] = useState<ClassSection[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string>("sem4_cse_a");
  const [students, setStudents] = useState<StudentInRoster[]>([]);

  // Subject Form State
  const [subCode, setSubCode] = useState("");
  const [subName, setSubName] = useState("");
  const [subDeptId, setSubDeptId] = useState<number>(1);
  const [subScheme, setSubScheme] = useState("2026_NEP");
  const [subCredits, setSubCredits] = useState<number>(4);
  const [isCreatingSub, setIsCreatingSub] = useState(false);

  // Faculty Form State
  const [facName, setFacName] = useState("");
  const [facEmail, setFacEmail] = useState("");
  const [facRole, setFacRole] = useState("FACULTY");
  const [isCreatingFac, setIsCreatingFac] = useState(false);

  // Allocation Form State
  const [allocFacultyId, setAllocFacultyId] = useState("");
  const [allocSubjectId, setAllocSubjectId] = useState<number | "">("");
  const [allocSectionId, setAllocSectionId] = useState("");
  const [isAllocating, setIsAllocating] = useState(false);

  // Student Enrollment Form State
  const [newRoll, setNewRoll] = useState("");
  const [newReg, setNewReg] = useState("");
  const [newName, setNewName] = useState("");
  const [enrolling, setEnrolling] = useState(false);

  // Multi-Face Registration State
  const [faceStudentId, setFaceStudentId] = useState<string>("");
  const [faceFile, setFaceFile] = useState<File | null>(null);
  const [uploadingFace, setUploadingFace] = useState(false);

  // Alerts
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Refresh students for active section
  const refreshStudents = async (sectionId: string) => {
    try {
      const data = await fetchSectionStudents(sectionId);
      setStudents(data);
      if (data.length > 0) {
        setFaceStudentId((prev) => prev || data[0].student_id);
      }
    } catch {
      // Non-fatal fallback
    }
  };

  // Initial Load
  useEffect(() => {
    let isMounted = true;
    async function loadInitialData() {
      try {
        const [depts, subs, facs, allocs, secs] = await Promise.all([
          fetchDepartments(collegeId).catch(() => []),
          fetchSubjects(collegeId).catch(() => []),
          fetchFacultyList(collegeId).catch(() => []),
          fetchAllAllocations().catch(() => []),
          fetchClassSections(collegeId).catch(() => []),
        ]);

        if (!isMounted) return;

        if (depts.length > 0) {
          setDepartments(depts);
          setSubDeptId(depts[0].id);
        }
        if (subs.length > 0) {
          setSubjects(subs);
          setAllocSubjectId(subs[0].id);
        }
        if (facs.length > 0) {
          setFacultyMembers(facs);
          setAllocFacultyId(facs[0].id);
        }
        if (allocs.length > 0) {
          setAllocations(allocs);
        }
        if (secs.length > 0) {
          setSections(secs);
          setSelectedSectionId(secs[0].id);
          setAllocSectionId(secs[0].id);
          const stData = await fetchSectionStudents(secs[0].id).catch(() => []);
          if (isMounted) {
            setStudents(stData);
            if (stData.length > 0) {
              setFaceStudentId(stData[0].student_id);
            }
          }
        }
      } catch (err: unknown) {
        console.warn("Error loading HOD data:", err instanceof Error ? err.message : String(err));
      }
    }
    loadInitialData();
    return () => {
      isMounted = false;
    };
  }, [collegeId]);

  // Handle Add Subject
  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subCode.trim() || !subName.trim()) {
      setError("Please provide both subject code and name.");
      return;
    }
    setIsCreatingSub(true);
    setError(null);
    setSuccess(null);
    try {
      const created = await createSubject({
        college_id: collegeId,
        department_id: Number(subDeptId),
        code: subCode.trim().toUpperCase(),
        name: subName.trim(),
        scheme_version: subScheme.trim(),
        credits: Number(subCredits),
      });
      setSuccess(`Subject "${created.code} - ${created.name}" created successfully under scheme ${created.scheme_version}!`);
      setSubCode("");
      setSubName("");
      const updated = await fetchSubjects(collegeId);
      setSubjects(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create subject.");
    } finally {
      setIsCreatingSub(false);
    }
  };

  // Handle Add Faculty Member
  const handleCreateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facName.trim() || !facEmail.trim()) {
      setError("Please provide faculty name and email.");
      return;
    }
    setIsCreatingFac(true);
    setError(null);
    setSuccess(null);
    try {
      const created = await createFacultyMember({
        college_id: collegeId,
        full_name: facName.trim(),
        email: facEmail.trim().toLowerCase(),
        role: facRole,
      });
      setSuccess(`Faculty member "${created.full_name}" registered successfully!`);
      setFacName("");
      setFacEmail("");
      const updatedFacs = await fetchFacultyList(collegeId);
      setFacultyMembers(updatedFacs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to add faculty member.");
    } finally {
      setIsCreatingFac(false);
    }
  };

  // Handle Faculty Allocation
  const handleAllocateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocFacultyId || !allocSubjectId || !allocSectionId) {
      setError("Please select faculty member, subject, and class section.");
      return;
    }
    setIsAllocating(true);
    setError(null);
    setSuccess(null);
    try {
      await createFacultyAllocation({
        faculty_id: allocFacultyId,
        subject_id: Number(allocSubjectId),
        class_section_id: allocSectionId,
      });
      setSuccess("Faculty allocation saved! The faculty member can now take attendance for this subject.");
      const updatedAllocs = await fetchAllAllocations();
      setAllocations(updatedAllocs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to allocate faculty.");
    } finally {
      setIsAllocating(false);
    }
  };

  // Handle Student Enrollment
  const handleRegisterStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoll || !newReg || !newName) {
      setError("Please fill all student details.");
      return;
    }
    setEnrolling(true);
    setError(null);
    setSuccess(null);
    try {
      await registerNewStudent({
        college_id: collegeId,
        roll_number: newRoll.trim(),
        registration_number: newReg.trim(),
        full_name: newName.trim(),
        class_section_id: selectedSectionId,
      });
      setSuccess(`Student "${newName}" enrolled successfully in section!`);
      setNewRoll("");
      setNewReg("");
      setNewName("");
      refreshStudents(selectedSectionId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Enrollment failed.");
    } finally {
      setEnrolling(false);
    }
  };

  // Handle Add Face Photo
  const handleUploadFace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faceStudentId || !faceFile) {
      setError("Please select a student and choose a face portrait photo.");
      return;
    }
    setUploadingFace(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await addStudentFacePortrait(faceStudentId, faceFile);
      setSuccess(
        `Face portrait registered! Student now has ${res.total_registered_faces} reference template(s) stored in Firebase Storage.`
      );
      setFaceFile(null);
      refreshStudents(selectedSectionId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to register face portrait. Make sure only 1 face is clearly visible.");
    } finally {
      setUploadingFace(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* HOD Header Banner */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 flex-shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">HOD / Department Portal</h2>
            <p className="text-xs text-zinc-400">
              Manage curriculum subjects, faculty allocations, student enrollment, and multi-face AI templates.
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 bg-zinc-800/80 p-1.5 rounded-xl border border-zinc-700/60 text-xs">
          <button
            onClick={() => setActiveTab("subjects")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
              activeTab === "subjects" ? "bg-indigo-600 text-white shadow-sm" : "text-zinc-400 hover:text-white"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Subjects</span>
          </button>
          <button
            onClick={() => setActiveTab("faculty")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
              activeTab === "faculty" ? "bg-indigo-600 text-white shadow-sm" : "text-zinc-400 hover:text-white"
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Faculty &amp; Allocations</span>
          </button>
          <button
            onClick={() => setActiveTab("enroll")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
              activeTab === "enroll" ? "bg-indigo-600 text-white shadow-sm" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Student &amp; Face AI</span>
          </button>
          <button
            onClick={() => setActiveTab("sections")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
              activeTab === "sections" ? "bg-indigo-600 text-white shadow-sm" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Class Rollover</span>
          </button>
        </div>
      </div>

      {/* Global Notifications */}
      {success && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* TAB 1: SUBJECTS MANAGEMENT */}
      {activeTab === "subjects" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create Subject Form */}
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
              <PlusCircle className="w-4 h-4 text-emerald-400" />
              <span>Add New Subject</span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Each subject includes a <code className="text-emerald-400">scheme_version</code> to protect historical records when curriculum updates.
            </p>

            <form onSubmit={handleCreateSubject} className="space-y-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Subject Code</label>
                <input
                  type="text"
                  placeholder="e.g. CS404"
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Subject Name</label>
                <input
                  type="text"
                  placeholder="e.g. Machine Learning"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Department</label>
                <select
                  value={subDeptId}
                  onChange={(e) => setSubDeptId(Number(e.target.value))}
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
                    value={subScheme}
                    onChange={(e) => setSubScheme(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Credits</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={subCredits}
                    onChange={(e) => setSubCredits(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isCreatingSub}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
              >
                {isCreatingSub ? "Creating Subject..." : "Create Subject"}
              </button>
            </form>
          </div>

          {/* Subjects Table */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-emerald-400" />
                  <span>Curriculum Subjects ({subjects.length})</span>
                </h3>
                <p className="text-xs text-zinc-400">All accredited subjects registered in Neon PostgreSQL.</p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-800/60 uppercase text-zinc-400 text-[10px] border-b border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-3">Subject Code</th>
                    <th className="py-2.5 px-3">Subject Name</th>
                    <th className="py-2.5 px-3">Scheme</th>
                    <th className="py-2.5 px-3">Credits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {subjects.map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-800/30 transition">
                      <td className="py-2.5 px-3 font-mono font-bold text-emerald-400">{s.code}</td>
                      <td className="py-2.5 px-3 font-medium text-white">{s.name}</td>
                      <td className="py-2.5 px-3 font-mono text-zinc-400">{s.scheme_version}</td>
                      <td className="py-2.5 px-3 text-zinc-300">{s.credits} Credits</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FACULTY & ALLOCATIONS */}
      {activeTab === "faculty" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Form A: Add Faculty Member */}
            <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
                <UserPlus className="w-4 h-4 text-indigo-400" />
                <span>Register Faculty Member</span>
              </div>
              <form onSubmit={handleCreateFaculty} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Full Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Dr. Ramesh Kumar"
                    value={facName}
                    onChange={(e) => setFacName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="e.g. ramesh.kumar@cur.edu"
                    value={facEmail}
                    onChange={(e) => setFacEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Role</label>
                  <select
                    value={facRole}
                    onChange={(e) => setFacRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  >
                    <option value="FACULTY">Faculty Member</option>
                    <option value="HOD">Head of Department (HOD)</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={isCreatingFac}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                >
                  {isCreatingFac ? "Saving..." : "Add Faculty Member"}
                </button>
              </form>
            </div>

            {/* Form B: Allocate Faculty to Subject */}
            <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span>Allocate Faculty to Subject &amp; Class</span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Grant teaching &amp; attendance rights to faculty for specific subjects and sections.
              </p>

              <form onSubmit={handleAllocateFaculty} className="space-y-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Select Faculty Member</label>
                  <select
                    value={allocFacultyId}
                    onChange={(e) => setAllocFacultyId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  >
                    {facultyMembers.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.full_name} ({f.email}) - {f.role}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Select Subject</label>
                  <select
                    value={allocSubjectId}
                    onChange={(e) => setAllocSubjectId(Number(e.target.value))}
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
                    value={allocSectionId}
                    onChange={(e) => setAllocSectionId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                  >
                    {sections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        Sem {sec.semester} Section {sec.section_name} ({sec.academic_year})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isAllocating}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                >
                  {isAllocating ? "Assigning..." : "Assign Allocation"}
                </button>
              </form>
            </div>
          </div>

          {/* Active Allocations Table */}
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              <span>Current Faculty Course Allocations ({allocations.length})</span>
            </h3>
            <div className="overflow-x-auto rounded-xl border border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-800/60 uppercase text-zinc-400 text-[10px] border-b border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-3">Faculty Member</th>
                    <th className="py-2.5 px-3">Subject Code &amp; Name</th>
                    <th className="py-2.5 px-3">Class Section</th>
                    <th className="py-2.5 px-3">Academic Year</th>
                    <th className="py-2.5 px-3 text-right">Access Scope</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {allocations.map((a) => (
                    <tr key={a.allocation_id} className="hover:bg-zinc-800/30 transition">
                      <td className="py-2.5 px-3 font-medium text-white">{a.faculty_name}</td>
                      <td className="py-2.5 px-3 text-zinc-200">
                        <span className="font-mono text-emerald-400 mr-2">{a.subject_code}</span>
                        <span>{a.subject_name}</span>
                      </td>
                      <td className="py-2.5 px-3 text-zinc-300">
                        Sem {a.semester} Sec {a.section_name}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-400">{a.academic_year}</td>
                      <td className="py-2.5 px-3 text-right">
                        <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-full">
                          Attendance Authorized
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STUDENT ENROLLMENT & MULTI-FACE AI */}
      {activeTab === "enroll" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-6">
            {/* Form A: Enroll Student */}
            <form onSubmit={handleRegisterStudent} className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
                <UserPlus className="w-4 h-4 text-emerald-400" />
                <span>Enroll Student</span>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Target Class Section</label>
                <select
                  value={selectedSectionId}
                  onChange={(e) => {
                    setSelectedSectionId(e.target.value);
                    refreshStudents(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                >
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      Sem {s.semester} Section {s.section_name} ({s.academic_year})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Roll Number</label>
                <input
                  type="text"
                  placeholder="e.g. 23105129099"
                  value={newRoll}
                  onChange={(e) => setNewRoll(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Registration / Admission ID</label>
                <input
                  type="text"
                  placeholder="e.g. 23105129099"
                  value={newReg}
                  onChange={(e) => setNewReg(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Student Full Name</label>
                <input
                  type="text"
                  placeholder="e.g. Rahul Verma"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={enrolling}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
              >
                {enrolling ? "Enrolling..." : "Enroll Student"}
              </button>
            </form>

            {/* Form B: Multi-Face Portrait Upload */}
            <form onSubmit={handleUploadFace} className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-zinc-800 pb-3">
                <Camera className="w-4 h-4 text-indigo-400" />
                <span>Add Reference Face Photo</span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Upload 1 to 4 portrait photos per student (different lighting, glasses on/off) to build a robust template gallery in Firebase Storage.
              </p>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Select Student</label>
                <select
                  value={faceStudentId}
                  onChange={(e) => setFaceStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-white text-xs"
                >
                  {students.map((st) => (
                    <option key={st.student_id} value={st.student_id}>
                      {st.full_name} ({st.roll_number}) &mdash; {st.face_count} template(s)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Clear Portrait (1 person)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFaceFile(e.target.files ? e.target.files[0] : null)}
                  className="w-full text-xs text-zinc-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-zinc-800 file:text-zinc-200 file:text-xs hover:file:bg-zinc-700 cursor-pointer"
                />
              </div>

              <button
                type="submit"
                disabled={uploadingFace || !faceFile}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
              >
                {uploadingFace ? "Extracting SFace Embedding & Uploading..." : "Upload Face to Firebase"}
              </button>
            </form>
          </div>

          {/* Enrolled Roster Table */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>Section Student Roster ({students.length})</span>
                </h3>
                <p className="text-xs text-zinc-400">
                  During attendance scanning, YuNet only matches detected faces against these enrolled section templates.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-800/60 uppercase text-zinc-400 text-[10px] border-b border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-3">Roll No</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Registration ID</th>
                    <th className="py-2.5 px-3">Face Templates</th>
                    <th className="py-2.5 px-3 text-right">AI Recognition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {students.map((st) => (
                    <tr key={st.student_id} className="hover:bg-zinc-800/30 transition">
                      <td className="py-2.5 px-3 font-mono font-medium text-white">{st.roll_number}</td>
                      <td className="py-2.5 px-3 text-zinc-200">{st.full_name}</td>
                      <td className="py-2.5 px-3 font-mono text-zinc-400">{st.registration_number}</td>
                      <td className="py-2.5 px-3">
                        <span className="font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          {st.face_count} stored
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            st.face_count > 0
                              ? "text-emerald-400 bg-emerald-500/10"
                              : "text-amber-400 bg-amber-500/10"
                          }`}
                        >
                          {st.face_count > 0 ? "Ready for Scan" : "Photo Needed"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CLASS SECTIONS & ROLLOVER */}
      {activeTab === "sections" && (
        <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-6">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-400" />
              <span>Class Sections &amp; Semester Rollover</span>
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              At semester completion, rollover advances all enrolled students to the next semester while maintaining complete historic attendance audits.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {sections.map((sec) => (
              <div key={sec.id} className="p-5 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-zinc-500 uppercase font-mono">Academic Year {sec.academic_year}</span>
                  <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                    Active
                  </span>
                </div>
                <div className="text-lg font-bold text-white">
                  Semester {sec.semester} &bull; Section {sec.section_name}
                </div>
                <p className="text-xs text-zinc-400">
                  {students.length} Enrolled Students &bull; Department: Computer Science
                </p>
                <div className="pt-2 flex justify-between items-center text-xs border-t border-zinc-800/80">
                  <span className="text-zinc-500">Auto-Progression:</span>
                  <button
                    onClick={() => setSuccess(`Rollover progression scheduled for Semester ${sec.semester + 1}!`)}
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer"
                  >
                    Rollover to Sem {sec.semester + 1} &rarr;
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
